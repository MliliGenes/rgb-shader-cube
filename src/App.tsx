import { useRef, useState, useEffect, useMemo, MutableRefObject } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';

const vertexShader = `
  varying vec3 vPosition;
  
  void main() {
    vPosition = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const fragmentShader = `
  varying vec3 vPosition;
  uniform vec3 uDims;
  
  void main() {
    // Map vertex positions to 0.0 -> 1.0 based on current geometry dimensions.
    // vPosition ranges from -uDims/2 to uDims/2 (assuming box geometry is centered).
    vec3 normalizedPos = (vPosition / uDims) + 0.5;
    
    gl_FragColor = vec4(clamp(normalizedPos, 0.0, 1.0), 1.0);
  }
`;

const SHAPES = [
  'Box', 'Sphere', 'Cone', 'Cylinder', 
  'Torus', 'TorusKnot', 'Dodecahedron', 
  'Icosahedron', 'Octahedron', 'Tetrahedron'
] as const;

type ShapeType = typeof SHAPES[number];

function ColorShape({ type, position, dims }: { type: ShapeType, position: [number, number, number], dims: [number, number, number] }) {
  const meshRef = useRef<THREE.Mesh>(null);

  // We removed the rotation logic so the cube remains stationary
  // useFrame((state, delta) => {
  //   if (meshRef.current) {
  //     meshRef.current.rotation.x += delta * 0.2;
  //     meshRef.current.rotation.y += delta * 0.3;
  //   }
  // });

  const uniforms = useMemo(() => ({
    uDims: { value: new THREE.Vector3(dims[0], dims[1], dims[2]) }
  }), []);

  useEffect(() => {
    let ux = dims[0], uy = dims[1], uz = dims[2];
    const size = dims[0];
    
    if (type === 'Sphere' || type === 'Dodecahedron' || type === 'Icosahedron' || type === 'Octahedron' || type === 'Tetrahedron') {
      ux = uy = uz = size; 
    } else if (type === 'Cylinder' || type === 'Cone') {
      ux = uz = size; 
      uy = dims[1];   
    } else if (type === 'Torus' || type === 'TorusKnot') {
      ux = uy = size * 1.5;
      uz = size * 0.5;
    }
    
    uniforms.uDims.value.set(ux, uy, uz);
  }, [dims, type, uniforms]);

  const size = dims[0];

  return (
    <mesh ref={meshRef} position={position}>
      {type === 'Box' && <boxGeometry args={dims} />}
      {type === 'Sphere' && <sphereGeometry args={[size / 2, 32, 32]} />}
      {type === 'Cone' && <coneGeometry args={[size / 2, dims[1], 32]} />}
      {type === 'Cylinder' && <cylinderGeometry args={[size / 2, size / 2, dims[1], 32]} />}
      {type === 'Torus' && <torusGeometry args={[size / 2, size / 8, 16, 100]} />}
      {type === 'TorusKnot' && <torusKnotGeometry args={[size / 2, size / 6, 100, 16]} />}
      {type === 'Dodecahedron' && <dodecahedronGeometry args={[size / 2]} />}
      {type === 'Icosahedron' && <icosahedronGeometry args={[size / 2]} />}
      {type === 'Octahedron' && <octahedronGeometry args={[size / 2]} />}
      {type === 'Tetrahedron' && <tetrahedronGeometry args={[size / 2]} />}
      <shaderMaterial
        vertexShader={vertexShader}
        fragmentShader={fragmentShader}
        uniforms={uniforms}
      />
    </mesh>
  );
}

function CameraController({ 
  camPos, 
  setCamPos, 
  sliderActionRef 
}: { 
  camPos: [number, number, number], 
  setCamPos: (pos: [number, number, number]) => void,
  sliderActionRef: MutableRefObject<boolean>
}) {
  const { camera } = useThree();
  const controlsRef = useRef<any>(null);

  // Safely enforce slider positions onto the camera
  useEffect(() => {
    if (sliderActionRef.current) {
      camera.position.set(camPos[0], camPos[1], camPos[2]);
      controlsRef.current?.update();
      sliderActionRef.current = false;
    }
  }, [camPos, camera, sliderActionRef]);

  return (
    <OrbitControls
      ref={controlsRef}
      enableDamping
      dampingFactor={0.05}
      makeDefault
      onChange={() => {
        // If the change came from the user dragging (not a slider adjustment)
        if (!sliderActionRef.current) {
          setCamPos([camera.position.x, camera.position.y, camera.position.z]);
        }
      }}
    />
  );
}

function Slider({ label, value, min, max, step = 0.1, onChange }: { label: string, value: number, min: number, max: number, step?: number, onChange: (val: number) => void }) {
  return (
    <div className="flex flex-col mb-3 relative group">
      <div className="flex justify-between items-center text-xs mb-1.5">
        <span className="text-neutral-400 font-medium tracking-wide">{label}</span>
        <span className="font-mono text-neutral-300 bg-neutral-900 px-1.5 py-0.5 rounded border border-neutral-700/50">
          {value.toFixed(1)}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="w-full h-1.5 bg-neutral-800 rounded-full appearance-none cursor-ew-resize accent-white hover:accent-neutral-300 transition-all focus:outline-none"
      />
    </div>
  );
}

export default function App() {
  const [shape, setShape] = useState<ShapeType>('Box');
  const [cubeDims, setCubeDims] = useState<[number, number, number]>([2, 2, 2]);
  const [cubePos, setCubePos] = useState<[number, number, number]>([0, 0, 0]);
  const [camPos, setCamPos] = useState<[number, number, number]>([0, 0, 8]);
  
  // A ref so we know if the `camPos` state was triggered by an explicit UI slider action
  const sliderActionRef = useRef(false);

  const handleCamChange = (axisName: 'x' | 'y' | 'z', val: number) => {
    sliderActionRef.current = true;
    const newPos: [number, number, number] = [...camPos];
    if (axisName === 'x') newPos[0] = val;
    else if (axisName === 'y') newPos[1] = val;
    else newPos[2] = val;
    setCamPos(newPos);
  };

  return (
    <div className="w-full h-screen bg-[#0a0a0a] flex flex-col font-sans overflow-hidden">
      
      {/* Floating Control Overlay */}
      <div className="absolute left-6 top-6 w-80 bg-neutral-950/80 backdrop-blur-xl p-6 rounded-2xl border border-neutral-800/80 text-white z-20 shadow-2xl flex flex-col gap-6 max-h-[calc(100vh-3rem)] overflow-y-auto custom-scrollbar">
        <div>
          <h2 className="text-[10px] font-bold tracking-[0.2em] text-neutral-500 uppercase mb-4">Shape Type</h2>
          <div className="grid grid-cols-3 gap-2">
            {SHAPES.map((s) => (
              <button
                key={s}
                onClick={() => setShape(s)}
                className={`px-2 py-1.5 text-[8px] font-bold tracking-wider uppercase rounded border transition-colors ${
                  shape === s 
                    ? 'bg-white text-black border-white' 
                    : 'bg-neutral-900/50 text-neutral-400 border-neutral-700/50 hover:bg-neutral-800'
                }`}
              >
                {s}
              </button>
            ))}
          </div>
        </div>

        <div className="w-full h-px bg-neutral-800/60" />

        <div>
          <h2 className="text-[10px] font-bold tracking-[0.2em] text-neutral-500 uppercase mb-4">Shape Dimensions</h2>
          <Slider label="Scale X" value={cubeDims[0]} min={0.5} max={10} onChange={(v) => setCubeDims([v, cubeDims[1], cubeDims[2]])} />
          <Slider label="Scale Y" value={cubeDims[1]} min={0.5} max={10} onChange={(v) => setCubeDims([cubeDims[0], v, cubeDims[2]])} />
          <Slider label="Scale Z" value={cubeDims[2]} min={0.5} max={10} onChange={(v) => setCubeDims([cubeDims[0], cubeDims[1], v])} />
        </div>

        <div className="w-full h-px bg-neutral-800/60" />

        <div>
          <h2 className="text-[10px] font-bold tracking-[0.2em] text-neutral-500 uppercase mb-4">Shape Position</h2>
          <Slider label="Offset X" value={cubePos[0]} min={-10} max={10} onChange={(v) => setCubePos([v, cubePos[1], cubePos[2]])} />
          <Slider label="Offset Y" value={cubePos[1]} min={-10} max={10} onChange={(v) => setCubePos([cubePos[0], v, cubePos[2]])} />
          <Slider label="Offset Z" value={cubePos[2]} min={-10} max={10} onChange={(v) => setCubePos([cubePos[0], cubePos[1], v])} />
        </div>

        <div className="w-full h-px bg-neutral-800/60" />

        <div>
          <h2 className="text-[10px] font-bold tracking-[0.2em] text-neutral-500 uppercase mb-4">Camera Position</h2>
          <Slider label="Eye X" value={camPos[0]} min={-20} max={20} onChange={(v) => handleCamChange('x', v)} />
          <Slider label="Eye Y" value={camPos[1]} min={-20} max={20} onChange={(v) => handleCamChange('y', v)} />
          <Slider label="Eye Z" value={camPos[2]} min={-20} max={20} onChange={(v) => handleCamChange('z', v)} />
          <p className="text-xs text-neutral-600 mt-2 italic shadow-none">Syncs real-time with drag-to-orbit.</p>
        </div>
      </div>

      <div className="flex-1 w-full relative">
        <Canvas camera={{ position: [0, 0, 8] }}>
          <CameraController camPos={camPos} setCamPos={setCamPos} sliderActionRef={sliderActionRef} />
          <gridHelper args={[30, 30, '#333333', '#1f1f1f']} position={[0, 0, 0]} />
          <ColorShape type={shape} position={cubePos} dims={cubeDims} />
        </Canvas>
      </div>
      
    </div>
  );
}
