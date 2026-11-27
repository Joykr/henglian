/* eslint-disable @typescript-eslint/no-explicit-any */
declare module "three" {
  export const WebGLRenderer: any;
  export const Scene: any;
  export const PerspectiveCamera: any;
  export const HemisphereLight: any;
  export const DirectionalLight: any;
  export const CircleGeometry: any;
  export const MeshStandardMaterial: any;
  export const Mesh: any;
  export const BufferGeometry: any;
  export const BufferAttribute: any;
  export const Group: any;
  export const CylinderGeometry: any;
  export const BoxGeometry: any;
  export const Vector3: any;
  export const Quaternion: any;
  export const Box3: any;
  export const Sphere: any;
}

declare module "three/examples/jsm/controls/OrbitControls.js" {
  export const OrbitControls: any;
}
