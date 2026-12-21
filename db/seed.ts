import { store } from './store.ts';

const shouldReset = process.argv.includes('--reset');

if (shouldReset) {
  store.resetToSeed();
  console.log('OrbitBoard store reset to seed data.');
} else {
  const ws = store.getWorkspace();
  const users = store.listUsers();
  console.log(`OrbitBoard store ready: workspace "${ws.name}", ${users.length} users.`);
}
