import { connectScale, getScaleState } from './bridge.js';

const portPath = process.argv[2];
const mode = portPath ? 'agent' : 'simulator';
const baudRate = Number(process.argv[3] || 9600);
await connectScale({ mode, portPath, baudRate, unit: process.argv[4] || 'lb' });
console.log(getScaleState().message);
setInterval(() => {
  const state = getScaleState();
  if (state.weightLb != null) console.log(`${state.updatedAt}  ${state.weightLb} lb  ${state.raw}`);
}, 1000);
