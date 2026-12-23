import express from 'express';
import { ObjectId } from 'mongodb';

const priorities = new Set(['low', 'medium', 'high']);
const statuses = new Set(['open', 'in-progress', 'resolved']);
const json = express.json({ limit: '16kb' });

function toResponse({ _id, ...issue }) {
  return { id: _id.toHexString(), ...issue };
}

function parseIssue(body, partial) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { error: 'Send an issue as a JSON object.' };
  }

  const fields = {};
  const { title, description, priority, status } = body;
  if (!partial || title !== undefined) {
    if (typeof title !== 'string' || !title.trim() || title.trim().length > 120) {
      return { error: 'Title must contain 1 to 120 characters.' };
    }
    fields.title = title.trim();
  }
  if (description !== undefined) {
    if (typeof description !== 'string' || description.trim().length > 2000) {
      return { error: 'Description must be text of at most 2000 characters.' };
    }
    fields.description = description.trim();
  }
  if (priority !== undefined) {
    if (!priorities.has(priority)) return { error: 'Priority must be low, medium, or high.' };
    fields.priority = priority;
  }
  if (partial && status !== undefined) {
    if (!statuses.has(status)) return { error: 'Status must be open, in-progress, or resolved.' };
    fields.status = status;
  }
  if (!Object.keys(fields).length) return { error: 'Provide at least one field to update.' };
  return { fields };
}

function issueBody(partial) {
  return (request, response, next) => {
    if (request.is('application/json') === false) {
      return response.status(415).json({ error: 'Use Content-Type: application/json.' });
    }
    const { error, fields } = parseIssue(request.body, partial);
    if (error) return response.status(400).json({ error });
    response.locals.fields = fields;
    next();
  };
}

export function createIssuesRouter(getIssues) {
  const router = express.Router();

  router.param('id', (_request, response, next, id) => {
    if (!/^[a-f\d]{24}$/i.test(id)) {
      return response.status(400).json({ error: 'Invalid issue ID.' });
    }
    response.locals.issueId = new ObjectId(id);
    next();
  });

  router.get('/', async (request, response) => {
    const { status } = request.query;
    if (status !== undefined && !statuses.has(status)) {
      return response.status(400).json({ error: 'Unknown issue status.' });
    }

    const issues = await getIssues();
    const filter = status === undefined ? {} : { status };
    const documents = await issues.find(filter).sort({ createdAt: -1, _id: -1 }).toArray();
    response.json(documents.map(toResponse));
  });

  router.post('/', json, issueBody(false), async (_request, response) => {
    const now = new Date();
    const issue = {
      description: '',
      priority: 'medium',
      ...response.locals.fields,
      status: 'open',
      createdAt: now,
      updatedAt: now,
    };

    const issues = await getIssues();
    const result = await issues.insertOne(issue);
    response.status(201).json(toResponse({ ...issue, _id: result.insertedId }));
  });

  router.patch('/:id', json, issueBody(true), async (_request, response) => {
    const issues = await getIssues();
    const document = await issues.findOneAndUpdate(
      { _id: response.locals.issueId },
      { $set: { ...response.locals.fields, updatedAt: new Date() } },
      { returnDocument: 'after' },
    );
    if (!document) return response.status(404).json({ error: 'Issue not found.' });
    response.json(toResponse(document));
  });

  router.delete('/:id', async (_request, response) => {
    const issues = await getIssues();
    const result = await issues.deleteOne({ _id: response.locals.issueId });
    if (!result.deletedCount) return response.status(404).json({ error: 'Issue not found.' });
    response.status(204).end();
  });

  return router;
}
