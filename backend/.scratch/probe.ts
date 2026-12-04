console.log('start');
const m = await import('../src/app.js');
m.createApp();
console.log('app ok');
process.exit(0);
