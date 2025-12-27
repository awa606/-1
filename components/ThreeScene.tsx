
import React, { useEffect, useRef, useImperativeHandle, forwardRef } from 'react';
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

interface ThreeSceneProps {
  onLoad: () => void;
}

export interface ThreeSceneRef {
  updateRotation: (x: number, y: number) => void;
  addMemory: (url: string) => void;
}

const ThreeScene = forwardRef<ThreeSceneRef, ThreeSceneProps>(({ onLoad }, ref) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const mainGroupRef = useRef<THREE.Group>(new THREE.Group());
  const memoriesGroupRef = useRef<THREE.Group>(new THREE.Group());
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const composerRef = useRef<EffectComposer | null>(null);
  const clock = useRef(new THREE.Clock());

  useImperativeHandle(ref, () => ({
    updateRotation: (x, y) => {
      // Mapping normalized CV coords to scene rotation
      // Center is 0.5, 0.5. We want -0.5 to 0.5 range for rotation
      const targetRX = (y - 0.5) * 0.4;
      const targetRY = (x - 0.5) * 0.8;
      mainGroupRef.current.rotation.x += (targetRX - mainGroupRef.current.rotation.x) * 0.1;
      mainGroupRef.current.rotation.y += (targetRY - mainGroupRef.current.rotation.y) * 0.1;
    },
    addMemory: (url) => {
      const textureLoader = new THREE.TextureLoader();
      textureLoader.load(url, (texture) => {
        const geo = new THREE.PlaneGeometry(3, 3);
        const mat = new THREE.MeshBasicMaterial({ 
          map: texture, 
          transparent: true, 
          opacity: 0,
          side: THREE.DoubleSide
        });
        const mesh = new THREE.Mesh(geo, mat);
        
        // Random position around tree
        const angle = Math.random() * Math.PI * 2;
        const radius = 10 + Math.random() * 5;
        const height = Math.random() * 20 - 5;
        mesh.position.set(
          Math.cos(angle) * radius,
          height,
          Math.sin(angle) * radius
        );
        mesh.lookAt(0, height, 0);
        
        // Simple entry animation logic could go here
        (mesh.userData as any).birth = clock.current.getElapsedTime();
        memoriesGroupRef.current.add(mesh);
      });
    }
  }));

  useEffect(() => {
    if (!containerRef.current) return;

    // --- Scene Setup ---
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x000000);

    const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 1000);
    camera.position.set(0, 2, 50);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(window.devicePixelRatio);
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.toneMapping = THREE.ReinhardToneMapping;
    renderer.toneMappingExposure = 2.2;
    containerRef.current.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

    // --- Post Processing ---
    const renderScene = new RenderPass(scene, camera);
    const bloomPass = new UnrealBloomPass(
      new THREE.Vector2(window.innerWidth, window.innerHeight),
      0.45, // strength
      0.4,  // radius
      0.7   // threshold
    );
    const composer = new EffectComposer(renderer);
    composer.addPass(renderScene);
    composer.addPass(bloomPass);
    composerRef.current = composer;

    // --- Lighting ---
    const ambient = new THREE.AmbientLight(0xffffff, 0.6);
    scene.add(ambient);

    const pointLight = new THREE.PointLight(0xffa500, 2, 50);
    pointLight.position.set(0, 5, 0);
    scene.add(pointLight);

    const spotLight = new THREE.SpotLight(0xd4af37, 1200);
    spotLight.position.set(30, 40, 40);
    spotLight.angle = Math.PI / 6;
    spotLight.penumbra = 0.5;
    scene.add(spotLight);

    // --- Tree Construction ---
    const mainGroup = mainGroupRef.current;
    scene.add(mainGroup);

    // Procedural Tree
    const treeGroup = new THREE.Group();
    const layers = 6;
    const goldMaterial = new THREE.MeshStandardMaterial({ 
      color: 0xd4af37, 
      metalness: 0.9, 
      roughness: 0.2,
      emissive: 0x442200
    });

    for (let i = 0; i < layers; i++) {
      const radius = (layers - i) * 3;
      const height = 6;
      const geo = new THREE.ConeGeometry(radius, height, 32, 1, true);
      const layer = new THREE.Mesh(geo, goldMaterial);
      layer.position.y = i * 4;
      treeGroup.add(layer);
    }

    // Tree Trunk
    const trunkGeo = new THREE.CylinderGeometry(1, 1.5, 5, 12);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x3d2b1f });
    const trunk = new THREE.Mesh(trunkGeo, trunkMat);
    trunk.position.y = -2.5;
    treeGroup.add(trunk);

    // Star on Top
    const starGeo = new THREE.OctahedronGeometry(1.5, 0);
    const starMat = new THREE.MeshBasicMaterial({ color: 0xfceea7 });
    const star = new THREE.Mesh(starGeo, starMat);
    star.position.y = (layers - 1) * 4 + 4;
    treeGroup.add(star);

    mainGroup.add(treeGroup);
    mainGroup.add(memoriesGroupRef.current);

    // --- Particles (Snow/Sparkles) ---
    const particleCount = 2000;
    const pGeo = new THREE.BufferGeometry();
    const pPos = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount * 3; i++) {
      pPos[i] = (Math.random() - 0.5) * 100;
    }
    pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
    const pMat = new THREE.PointsMaterial({ color: 0xfceea7, size: 0.1, transparent: true, opacity: 0.6 });
    const particles = new THREE.Points(pGeo, pMat);
    scene.add(particles);

    // --- Animation Loop ---
    const animate = () => {
      requestAnimationFrame(animate);
      const delta = clock.current.getDelta();
      const elapsed = clock.current.getElapsedTime();

      // Slow idle rotation if no hand input
      treeGroup.rotation.y += 0.005;

      // Update particles
      const positions = pGeo.attributes.position.array as Float32Array;
      for (let i = 1; i < positions.length; i += 3) {
        positions[i] -= 0.05;
        if (positions[i] < -20) positions[i] = 30;
      }
      pGeo.attributes.position.needsUpdate = true;

      // Update memories appearance
      memoriesGroupRef.current.children.forEach((child) => {
        const mesh = child as THREE.Mesh;
        const mat = mesh.material as THREE.MeshBasicMaterial;
        const age = elapsed - (mesh.userData.birth || 0);
        if (age < 2) mat.opacity = age / 2;
        
        // Floating motion
        mesh.position.y += Math.sin(elapsed + mesh.position.x) * 0.005;
      });

      composer.render();
    };

    animate();
    onLoad();

    // Resize Handler
    const handleResize = () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
      composer.setSize(window.innerWidth, window.innerHeight);
    };
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      renderer.dispose();
    };
  }, []);

  return <div ref={containerRef} className="fixed inset-0 z-0" />;
});

export default ThreeScene;
