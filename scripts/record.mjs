// Breaks each room of a running shop twice and saves how the agents handled it, with both endings.
// Usage: npm run record [-- http://localhost:8080]
import { writeFile } from 'node:fs/promises';

const api = `${process.argv[2] ?? 'http://localhost:8080'}/api`;
const scenarios = ['MEMORY_LEAK', 'DEADLOCK', 'CONNECTION_LEAK', 'MISSING_TIMEOUT'];

async function call(path, method = 'GET', body) {
  const response = await fetch(api + path, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body && JSON.stringify(body),
  });
  if (!response.ok) {
    throw new Error(`${method} ${path}: ${response.status}`);
  }
  return response.json();
}

async function waitWhile(id, statuses) {
  for (;;) {
    const incident = await call(`/incidents/${id}`);
    if (!statuses.includes(incident.status)) {
      return incident;
    }
    await new Promise((resolve) => setTimeout(resolve, 300));
  }
}

/** The stream sends the past events first and then stays open, so it is read until it goes quiet. */
async function timeline(id) {
  const response = await fetch(`${api}/incidents/${id}/stream`);
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let text = '';
  for (;;) {
    const quiet = new Promise((resolve) => setTimeout(resolve, 1_500, { done: true }));
    const { done, value } = await Promise.race([reader.read(), quiet]);
    if (done) {
      await reader.cancel();
      break;
    }
    text += value;
  }
  return text
    .split('\n')
    .filter((line) => line.startsWith('data:'))
    .map((line) => JSON.parse(line.slice(5)));
}

async function run(scenario, decision) {
  const opened = await call('/incidents', 'POST', { scenario });
  const diagnosed = await waitWhile(opened.id, ['INVESTIGATING']);
  if (diagnosed.status !== 'AWAITING_APPROVAL' || !diagnosed.diagnosis.correct) {
    throw new Error(`${scenario} was not diagnosed. Try again.`);
  }
  const before = (await timeline(opened.id)).length;
  await call(`/incidents/${opened.id}/${decision}`, 'POST');
  const ended = await waitWhile(opened.id, ['AWAITING_APPROVAL', 'REMEDIATING']);
  return { opened, diagnosed, ended, before, events: await timeline(opened.id) };
}

async function record(scenario) {
  const approved = await run(scenario, 'approval');
  const rejected = await run(scenario, 'rejection');
  const id = `recorded-${scenario}`;
  const numbered = (events, first) =>
    events.map((event, index) => ({ ...event, sequence: first + index }));
  return {
    opened: { ...approved.opened, id },
    investigation: {
      incident: { ...approved.diagnosed, id },
      events: numbered(approved.events.slice(0, approved.before), 1),
    },
    approval: {
      incident: { ...approved.ended, id },
      events: numbered(approved.events.slice(approved.before), approved.before + 1),
    },
    rejection: {
      incident: {
        ...approved.diagnosed,
        id,
        status: rejected.ended.status,
        outcome: rejected.ended.outcome,
      },
      events: numbered(rejected.events.slice(rejected.before), approved.before + 1),
    },
  };
}

const recordings = {};
for (const scenario of scenarios) {
  recordings[scenario] = await record(scenario);
  console.log(`${scenario}: ${recordings[scenario].investigation.events.length} events`);
}
await writeFile('public/recordings.json', `${JSON.stringify(recordings, null, 1)}\n`);
