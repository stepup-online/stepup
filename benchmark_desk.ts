import { performance } from 'perf_hooks';

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

async function executeFollowUpAction(id) {
  // Simulate DB access + processing
  await sleep(10);
  if (id === 3) throw new Error("Some error");
  return { mode: "email", recipient: `user${id}@example.com` };
}

async function testSequential(targets) {
  const results = [];
  for (const item of targets) {
    try {
      const executed = await executeFollowUpAction(item.id);
      results.push({ ticketId: item.id, mode: executed.mode, recipient: executed.recipient });
    } catch (error) {
      results.push({ ticketId: item.id, error: error.message });
    }
  }
  return results;
}

async function testConcurrent(targets) {
  const results = await Promise.all(
    targets.map(async (item) => {
      try {
        const executed = await executeFollowUpAction(item.id);
        return { ticketId: item.id, mode: executed.mode, recipient: executed.recipient };
      } catch (error) {
        return { ticketId: item.id, error: error.message };
      }
    })
  );
  return results;
}

async function run() {
  const targets = Array.from({ length: 50 }, (_, i) => ({ id: i }));

  const startSeq = performance.now();
  await testSequential(targets);
  const endSeq = performance.now();
  console.log(`Sequential: ${endSeq - startSeq}ms`);

  const startConc = performance.now();
  await testConcurrent(targets);
  const endConc = performance.now();
  console.log(`Concurrent: ${endConc - startConc}ms`);
}

run();
