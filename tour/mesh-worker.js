import { buildMesh } from './mesh.js';
self.onmessage = ({ data }) => {
  const mesh = buildMesh(data);
  self.postMessage({ id: data.id, mesh }, [mesh.positions.buffer, mesh.uv.buffer, mesh.triangles.buffer]);
};
