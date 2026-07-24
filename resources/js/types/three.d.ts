declare module 'three' {
    namespace THREE {
        type Camera = any;
        type Scene = any;
        type WebGLRenderer = any;
        type PerspectiveCamera = any;
        type OrthographicCamera = any;
        type Group = any;
        type Texture = any;
        type Object3D = any;
        type Mesh = any;
        type BufferGeometry = any;
    }

    const THREE: any;

    export = THREE;
}

declare module 'three/examples/jsm/controls/OrbitControls.js' {
    export class OrbitControls {
        constructor(camera: any, domElement: HTMLElement);
        [key: string]: any;
    }
}
