// =========================================================
// 전시관 1: 《비단실의 궤적: 실크 아뜰리에 3D 가상 피팅 시뮬레이터》
// 9번 사진 진품 한복 + 직조 바탕/문양 선명화 + 우측 시야 확보 + 3D 볼륨 매듭 (v7)
// =========================================================

class SilkSimulator {
  constructor() {
    this.container = document.getElementById('canvas-container');
    this.canvas = document.getElementById('three-canvas');
    
    // 시뮬레이터 상태값
    this.state = {
      outfitStyle: 'hanbok',  // 기본: 기품 있는 전통 모던 한복
      colorTarget: 'chima',   // 'chima' (치마) 또는 'jeogori' (저고리)
      chimaColor: 0x1b2d4f,   // 깊이 있고 기품 있는 짙은 남색 (Navy Silk)
      chimaColorName: '심해 인디고 (Deep Navy)',
      jeogoriColor: 0xfdfbf7, // 단아한 백옥 미색 (Ivory Silk)
      jeogoriColorName: '백옥 미색 (Pure Pearl)',
      weaveStyle: 'oxford',   // ★ 기본: 옥스퍼드 조직으로 확실히 보이게 설정
      patternStyle: 'chokseok',// 전통 문양 스타일 (기본: 촉석루)
      hasLace: false,         // ★ 레이스 온/오프 상태
      isBrushMode: false,     // ★ 기본값: OFF (사용자가 켜고 싶을 때 클릭하여 켬)
      activeBrush: 'soeko',   // ★ 2번째 사진 전통 문양 브러쉬 ('soeko', 'gokdu', 'dolgim', 'gori', 'yeoui', 'gureum')
      brushColor: '#ffd700',  // 브러쉬 금박 색상
      brushStrokes: [],       // 마우스로 직접 그린 전통 문양 데이터
      maedeupScale: 1.0,      // 매듭 크기 배율
      isAutoRotate: true,     // 기본 회전 켜짐
      lightingMode: 'studio',
      attachedMaedeups: []
    };

    // 회전 물리
    this.physics = {
      prevRotationY: 0,
      skirtFlare: 0
    };

    this.raycaster = new THREE.Raycaster();
    this.mouse = new THREE.Vector2();

    this.initThree();
    this.buildOutfit();
    this.createFiberOpticParticles();
    this.setupLighting();
    this.bindEvents();
    this.setupDragAndDrop();
    this.setupBrushDrawing();
    this.animate();
  }

  initThree() {
    if (typeof THREE === 'undefined') {
      console.warn('Three.js CDN 로딩 대기 또는 오프라인 환경 - 2.5D 고화질 캔버스 모드로 작동');
      this.initFallback2D();
      return;
    }

    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || (window.innerHeight - 68);
    const isMobile = window.innerWidth <= 768;
    const centerX = isMobile ? 0 : 0.55;

    // Scene
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0e1f1a);
    this.scene.fog = new THREE.FogExp2(0x0e1f1a, 0.015);

    // Camera - 모바일은 정중앙(0), 데스크톱은 툴바 피해서 우측(0.55)
    this.camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);
    this.camera.position.set(centerX, isMobile ? 0.75 : 0.85, isMobile ? 4.8 : 4.4);

    // Renderer
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      alpha: true,
      preserveDrawingBuffer: true
    });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    // 과도한 노출(1.75)로 인한 색상 탈색 및 날림 방지: 자연스럽고 정확한 발색을 위한 1.05 표준 노출
    this.renderer.toneMappingExposure = 1.05;

    // Controls
    if (typeof THREE.OrbitControls !== 'undefined') {
      this.controls = new THREE.OrbitControls(this.camera, this.renderer.domElement);
      this.controls.enableDamping = true;
      this.controls.dampingFactor = 0.06;
      this.controls.maxPolarAngle = Math.PI / 2 + 0.1;
      this.controls.minDistance = 2.0;
      this.controls.maxDistance = 7.0;
      this.controls.target.set(centerX, isMobile ? 0.45 : 0.55, 0);
    }

    this.createPedestal();
    this.createStudioBackdrop();

    window.addEventListener('resize', () => this.onWindowResize());
  }

  initFallback2D() {
    this.isFallback = true;
    const ctx = this.canvas.getContext('2d');
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || (window.innerHeight - 68);
    this.canvas.width = width;
    this.canvas.height = height;

    let rot = 0;
    const draw = () => {
      if (!this.isFallback) return;
      ctx.fillStyle = '#0e1f1a';
      ctx.fillRect(0, 0, width, height);

      const cx = width * 0.62; // 우측 배치
      const cy = height / 2 + 30;

      ctx.fillStyle = 'rgba(212, 175, 55, 0.3)';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 180, 160, 40, 0, 0, Math.PI * 2);
      ctx.fill();

      rot += 0.02;
      ctx.save();
      ctx.translate(cx, cy);

      const grad = ctx.createLinearGradient(0, -150, 0, 180);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.3, '#' + this.state.chimaColor.toString(16).padStart(6, '0'));
      grad.addColorStop(1, '#' + this.state.chimaColor.toString(16).padStart(6, '0'));

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(-20, -140);
      ctx.bezierCurveTo(40, -100, -50 + Math.sin(rot) * 15, 0, -120 + Math.cos(rot) * 20, 160);
      ctx.bezierCurveTo(0, 190, 60, 190, 130 + Math.sin(rot) * 20, 160);
      ctx.bezierCurveTo(60 + Math.cos(rot) * 15, 0, -20, -100, 20, -140);
      ctx.closePath();
      ctx.fill();

      ctx.restore();
      requestAnimationFrame(draw);
    };
    draw();
  }

  createPedestal() {
    const isMobile = window.innerWidth <= 768;
    const centerX = isMobile ? 0 : 0.55;

    this.pedestalGroup = new THREE.Group();

    const baseGeo = new THREE.CylinderGeometry(1.5, 1.6, 0.12, 64);
    const baseMat = new THREE.MeshStandardMaterial({
      color: 0x142822,
      metalness: 0.6,
      roughness: 0.3
    });
    const baseMesh = new THREE.Mesh(baseGeo, baseMat);
    baseMesh.position.set(centerX, -1.2, 0);
    this.pedestalGroup.add(baseMesh);

    const ringGeo = new THREE.RingGeometry(1.3, 1.48, 64);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xd4af37,
      side: THREE.DoubleSide
    });
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.rotation.x = -Math.PI / 2;
    ringMesh.position.set(centerX, -1.13, 0);
    this.pedestalGroup.add(ringMesh);

    this.scene.add(this.pedestalGroup);
  }

  createStudioBackdrop() {
    const isMobile = window.innerWidth <= 768;
    const centerX = isMobile ? 0 : 0.55;

    const glowGeo = new THREE.PlaneGeometry(8, 8);
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    const grad = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
    grad.addColorStop(0, 'rgba(80, 160, 130, 0.25)');
    grad.addColorStop(0.6, 'rgba(20, 50, 40, 0.08)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);

    const glowTex = new THREE.CanvasTexture(canvas);
    const glowMat = new THREE.MeshBasicMaterial({
      map: glowTex,
      transparent: true,
      depthWrite: false
    });
    this.glowMesh = new THREE.Mesh(glowGeo, glowMat);
    this.glowMesh.position.set(centerX, 0.8, -1.8);
    this.scene.add(this.glowMesh);
  }

  // 의상 빌드
  buildOutfit() {
    if (this.outfitGroup) {
      this.scene.remove(this.outfitGroup);
    }

    const isMobile = window.innerWidth <= 768;
    const centerX = isMobile ? 0 : 0.55;

    this.outfitGroup = new THREE.Group();
    // 모바일은 0(중앙), 데스크톱은 0.55(우측)
    this.outfitGroup.position.set(centerX, 0, 0);

    // 마네킹 기둥
    const poleGeo = new THREE.CylinderGeometry(0.02, 0.02, 2.5, 16);
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, metalness: 0.9, roughness: 0.2 });
    const pole = new THREE.Mesh(poleGeo, poleMat);
    pole.position.y = 0.1;
    this.outfitGroup.add(pole);

    // 천연 실크 직물 셰이더 (Fabric Sheen) - 부드러운 실크 광택과 정확한 발색 보장
    this.chimaMaterial = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.52,
      metalness: 0.02,
      clearcoat: 0.16,
      clearcoatRoughness: 0.42,
      ior: 1.48,
      side: THREE.DoubleSide
    });

    this.jeogoriMaterial = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.50,
      metalness: 0.02,
      clearcoat: 0.15,
      clearcoatRoughness: 0.42,
      ior: 1.48,
      side: THREE.DoubleSide
    });

    if (this.state.outfitStyle === 'hanbok') {
      this.createAuthenticHanbokGeometry();
    } else {
      this.createCleanDressGeometry();
    }

    // ★ 실시간 3D 브러쉬 데칼 그룹 초기화
    this.brushMeshGroup = new THREE.Group();
    this.outfitGroup.add(this.brushMeshGroup);

    // ★ 레이스 프릴 장식 빌드
    this.createLaceGeometry();

    this.updateCombinedTexture();
    this.rebuildAttachedMaedeups();

    this.scene.add(this.outfitGroup);
  }

  // ★ 스캘럽 크로셰 손뜨개 레이스 텍스처 생성 (lace moon 실물 레퍼런스 반영)
  createCrochetLaceTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const numScallops = 16;
    const sw = canvas.width / numScallops; // 64px 폭

    // 1) 상단 직조 헤더 테이프 밴드 (y: 6 ~ 42)
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 8, canvas.width, 32);

    // 상단 밴드 스티치 구멍들 (레이스 바느질 땀 투각)
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    for (let x = 4; x < canvas.width; x += 16) {
      ctx.fillRect(x, 16, 8, 14);
    }
    ctx.restore();

    // 2) 중간 아일렛 사다리꼴 오픈워크 망사 (y: 40 ~ 95)
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 42, canvas.width, 4);
    ctx.fillRect(0, 92, canvas.width, 4);

    // 사다리꼴 격자 스티치 및 마름모 홀
    for (let i = 0; i < numScallops * 2; i++) {
      const x = i * (sw / 2);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(x, 44);
      ctx.lineTo(x, 92);
      ctx.stroke();

      // 마름모 오픈워크 구멍 투각
      ctx.save();
      ctx.globalCompositeOperation = 'destination-out';
      ctx.beginPath();
      ctx.arc(x + sw / 4, 67, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 3) 하단 부채꼴 스캘럽 (y: 92 ~ 240) - 사용자 사진의 둥근 조개 아치 크로셰 레이스
    for (let i = 0; i < numScallops; i++) {
      const cx = i * sw + sw / 2;
      const cy = 92;
      const r = sw / 2 - 1; // 반경 ~31px

      // 메인 스캘럽 반원 채우기
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI, false);
      ctx.fill();

      // 스캘럽 내부 정교한 투각 아치 구멍 (크로셰 뜨개 기법)
      ctx.save();
      ctx.globalCompositeOperation = 'destination-out';

      // 1단 아치 투각 라인
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.68, 0.12 * Math.PI, 0.88 * Math.PI, false);
      ctx.stroke();

      // 2단 방사형 꽃잎 구멍 5개
      for (let a = 0.2; a <= 0.8; a += 0.15) {
        const rad = a * Math.PI;
        const hx = cx + Math.cos(rad) * (r * 0.38);
        const hy = cy + Math.sin(rad) * (r * 0.38);
        ctx.beginPath();
        ctx.arc(hx, hy, 4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // 스캘럽 가장자리 피코(Picot) 방울 돌기 7개 (손뜨개 특유의 올록볼록한 끝단)
      ctx.fillStyle = '#ffffff';
      for (let p = 1; p <= 7; p++) {
        const pr = (p / 8) * Math.PI;
        const px = cx + Math.cos(pr) * (r + 2.5);
        const py = cy + Math.sin(pr) * (r + 2.5);
        ctx.beginPath();
        ctx.arc(px, py, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.repeat.set(4, 1); // 16 * 4 = 64개 스캘럽이 치마 둘레에 촘촘하게 배치
    tex.needsUpdate = true;
    return tex;
  }

  // ★ 실크 크로셰 레이스 트림 장식 지오메트리 (치마 밑단 적용 & 온/오프 기능)
  createLaceGeometry() {
    if (this.laceGroup) {
      this.outfitGroup.remove(this.laceGroup);
    }
    this.laceGroup = new THREE.Group();

    const laceTex = this.createCrochetLaceTexture();
    const laceMat = new THREE.MeshStandardMaterial({
      map: laceTex,
      alphaMap: laceTex,
      transparent: true,
      alphaTest: 0.15,
      roughness: 0.65,
      metalness: 0.05,
      side: THREE.DoubleSide,
      depthWrite: false
    });

    if (this.state.outfitStyle === 'hanbok') {
      // 한복 치마 밑단 크로셰 스캘럽 레이스 트림 (치마 밑단 y = -1.18에 자연스럽게 레이어링)
      const lacePoints = [];
      lacePoints.push(new THREE.Vector2(1.295, -1.06));
      lacePoints.push(new THREE.Vector2(1.315, -1.18));
      lacePoints.push(new THREE.Vector2(1.335, -1.28));
      const laceGeo = new THREE.LatheGeometry(lacePoints, 96);

      // 레이스 주름 잔물결
      const pos = laceGeo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const angle = Math.atan2(pos.getZ(i), pos.getX(i));
        const ruff = Math.sin(angle * 64) * 0.012;
        pos.setY(i, pos.getY(i) + ruff);
      }
      laceGeo.computeVertexNormals();

      const laceMesh = new THREE.Mesh(laceGeo, laceMat);
      this.laceGroup.add(laceMesh);

      // 소매 끝동 미니 크로셰 레이스 트림
      const leftSleeveLace = new THREE.Mesh(new THREE.CylinderGeometry(0.096, 0.105, 0.04, 32, 1, true), laceMat);
      leftSleeveLace.position.set(-0.36, 0.58, 0.02);
      leftSleeveLace.rotation.x = Math.PI / 2;
      this.laceGroup.add(leftSleeveLace);

      const rightSleeveLace = new THREE.Mesh(new THREE.CylinderGeometry(0.096, 0.105, 0.04, 32, 1, true), laceMat);
      rightSleeveLace.position.set(0.36, 0.58, 0.02);
      rightSleeveLace.rotation.x = Math.PI / 2;
      this.laceGroup.add(rightSleeveLace);

    } else {
      // 서양 드레스 치마 밑단 와이드 스캘럽 레이스 트림
      const lacePoints = [];
      lacePoints.push(new THREE.Vector2(1.445, -1.06));
      lacePoints.push(new THREE.Vector2(1.475, -1.18));
      lacePoints.push(new THREE.Vector2(1.505, -1.28));
      const laceGeo = new THREE.LatheGeometry(lacePoints, 96);
      const pos = laceGeo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const angle = Math.atan2(pos.getZ(i), pos.getX(i));
        const ruff = Math.sin(angle * 64) * 0.015;
        pos.setY(i, pos.getY(i) + ruff);
      }
      laceGeo.computeVertexNormals();

      const laceMesh = new THREE.Mesh(laceGeo, laceMat);
      this.laceGroup.add(laceMesh);

      // 드레스 가슴 네크라인 레이스 트림
      const neckLace = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.25, 0.035, 48, 1, true), laceMat);
      neckLace.position.set(0, 1.48, 0.05);
      neckLace.rotation.x = Math.PI / 2.3;
      this.laceGroup.add(neckLace);
    }

    this.laceGroup.visible = this.state.hasLace;
    this.outfitGroup.add(this.laceGroup);
  }

  // 레이스 온/오프 토글 함수
  setLace(enable) {
    this.state.hasLace = enable;
    if (this.laceGroup) {
      this.laceGroup.visible = enable;
    }
  }

  // 9번 사진 전통 한복 완벽 구현
  createAuthenticHanbokGeometry() {
    this.interactableMeshes = [];

    // 1) 치마 (Chima) - 96 세그먼트 스무스 항아리 라인
    const chimaPoints = [];
    chimaPoints.push(new THREE.Vector2(0.25, 0.95));
    chimaPoints.push(new THREE.Vector2(0.56, 0.76));
    chimaPoints.push(new THREE.Vector2(0.98, 0.25));
    chimaPoints.push(new THREE.Vector2(1.18, -0.45));
    chimaPoints.push(new THREE.Vector2(1.28, -1.05));
    chimaPoints.push(new THREE.Vector2(1.30, -1.18));

    this.chimaGeo = new THREE.LatheGeometry(chimaPoints, 96);
    this.originalChimaPositions = this.chimaGeo.attributes.position.clone();

    const pos = this.chimaGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      const angle = Math.atan2(pos.getZ(i), pos.getX(i));
      const pleat = Math.sin(angle * 32) * 0.022 * (1.0 - y);
      pos.setX(i, pos.getX(i) + Math.cos(angle) * pleat);
      pos.setZ(i, pos.getZ(i) + Math.sin(angle) * pleat);
    }
    this.chimaGeo.computeVertexNormals();

    this.chimaMesh = new THREE.Mesh(this.chimaGeo, this.chimaMaterial);
    this.outfitGroup.add(this.chimaMesh);
    this.interactableMeshes.push(this.chimaMesh);

    // 2) 저고리 몸판
    const jeogoriGeo = new THREE.CylinderGeometry(0.20, 0.26, 0.48, 64);
    this.jeogoriMesh = new THREE.Mesh(jeogoriGeo, this.jeogoriMaterial);
    this.jeogoriMesh.position.y = 1.20;
    this.outfitGroup.add(this.jeogoriMesh);
    this.interactableMeshes.push(this.jeogoriMesh);

    // 3) 어깨에서 차분하게 아래로 수직으로 떨어지는 얌전한 소매
    const leftSleeveCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.19, 1.40, 0.0),
      new THREE.Vector3(-0.32, 1.25, 0.02),
      new THREE.Vector3(-0.38, 0.98, 0.03),
      new THREE.Vector3(-0.36, 0.65, 0.02)
    ]);
    const leftSleeveGeo = new THREE.TubeGeometry(leftSleeveCurve, 32, 0.085, 24, false);
    const leftSleeveMesh = new THREE.Mesh(leftSleeveGeo, this.jeogoriMaterial);
    this.outfitGroup.add(leftSleeveMesh);

    // 소매 끝동 흰색 거들지
    const leftCuffGeo = new THREE.CylinderGeometry(0.09, 0.092, 0.08, 24);
    const cuffMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 });
    const leftCuffMesh = new THREE.Mesh(leftCuffGeo, cuffMat);
    leftCuffMesh.position.set(-0.36, 0.62, 0.02);
    this.outfitGroup.add(leftCuffMesh);

    const rightSleeveCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.19, 1.40, 0.0),
      new THREE.Vector3(0.32, 1.25, 0.02),
      new THREE.Vector3(0.38, 0.98, 0.03),
      new THREE.Vector3(0.36, 0.65, 0.02)
    ]);
    const rightSleeveGeo = new THREE.TubeGeometry(rightSleeveCurve, 32, 0.085, 24, false);
    const rightSleeveMesh = new THREE.Mesh(rightSleeveGeo, this.jeogoriMaterial);
    this.outfitGroup.add(rightSleeveMesh);

    const rightCuffMesh = new THREE.Mesh(leftCuffGeo, cuffMat);
    rightCuffMesh.position.set(0.36, 0.62, 0.02);
    this.outfitGroup.add(rightCuffMesh);

    // 4) 깃 & 동정
    const collarGeo = new THREE.TorusGeometry(0.19, 0.022, 20, 48, Math.PI);
    const collarMat = new THREE.MeshStandardMaterial({ color: 0x1b2d4f, roughness: 0.25 });
    const collarMesh = new THREE.Mesh(collarGeo, collarMat);
    collarMesh.rotation.x = Math.PI / 2.2;
    collarMesh.position.set(0, 1.44, 0.04);
    this.outfitGroup.add(collarMesh);

    const innerDongjeong = new THREE.TorusGeometry(0.185, 0.012, 16, 48, Math.PI);
    const innerMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2 });
    const innerMesh = new THREE.Mesh(innerDongjeong, innerMat);
    innerMesh.rotation.x = Math.PI / 2.2;
    innerMesh.position.set(0, 1.455, 0.045);
    this.outfitGroup.add(innerMesh);

    // 5) 저고리 옷고름 매듭과 자락
    const knotKnotGeo = new THREE.TorusGeometry(0.042, 0.018, 16, 24);
    const goreumMat = new THREE.MeshPhysicalMaterial({
      color: 0x1b2d4f,
      roughness: 0.25,
      clearcoat: 0.6
    });
    const knotMesh = new THREE.Mesh(knotKnotGeo, goreumMat);
    knotMesh.position.set(0.04, 1.20, 0.24);
    knotMesh.rotation.y = -0.15;
    this.outfitGroup.add(knotMesh);

    const ribbon1Curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.04, 1.20, 0.25),
      new THREE.Vector3(0.06, 0.85, 0.35),
      new THREE.Vector3(0.07, 0.35, 0.45),
      new THREE.Vector3(0.06, -0.40, 0.55),
      new THREE.Vector3(0.05, -0.90, 0.60)
    ]);
    const ribbon1Geo = new THREE.TubeGeometry(ribbon1Curve, 36, 0.028, 16, false);
    const ribbon1Mesh = new THREE.Mesh(ribbon1Geo, goreumMat);
    this.outfitGroup.add(ribbon1Mesh);

    const ribbon2Curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.02, 1.18, 0.25),
      new THREE.Vector3(0.03, 0.90, 0.33),
      new THREE.Vector3(0.04, 0.55, 0.40),
      new THREE.Vector3(0.03, -0.20, 0.50)
    ]);
    const ribbon2Geo = new THREE.TubeGeometry(ribbon2Curve, 24, 0.025, 16, false);
    const ivoryMat = new THREE.MeshPhysicalMaterial({ color: 0xf5eedc, roughness: 0.25 });
    const ribbon2Mesh = new THREE.Mesh(ribbon2Geo, ivoryMat);
    this.outfitGroup.add(ribbon2Mesh);
  }

  // 서양 드레스
  createCleanDressGeometry() {
    this.interactableMeshes = [];

    const points = [];
    points.push(new THREE.Vector2(0.18, 1.55));
    points.push(new THREE.Vector2(0.28, 1.35));
    points.push(new THREE.Vector2(0.20, 0.95));
    points.push(new THREE.Vector2(0.42, 0.5));
    points.push(new THREE.Vector2(0.85, -0.2));
    points.push(new THREE.Vector2(1.35, -1.05));
    points.push(new THREE.Vector2(1.45, -1.18));

    this.chimaGeo = new THREE.LatheGeometry(points, 96);
    this.originalChimaPositions = this.chimaGeo.attributes.position.clone();

    const pos = this.chimaGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      const angle = Math.atan2(pos.getZ(i), pos.getX(i));
      if (y < 0.6) {
        const wave = Math.sin(angle * 8) * 0.07 * (0.8 - y);
        pos.setX(i, pos.getX(i) + Math.cos(angle) * wave);
        pos.setZ(i, pos.getZ(i) + Math.sin(angle) * wave);
      }
    }
    this.chimaGeo.computeVertexNormals();

    this.chimaMesh = new THREE.Mesh(this.chimaGeo, this.chimaMaterial);
    this.outfitGroup.add(this.chimaMesh);
    this.interactableMeshes.push(this.chimaMesh);
  }

  // 치마 회전 물리
  updateDynamicSkirtPhysics() {
    if (!this.chimaMesh || !this.originalChimaPositions) return;

    const deltaRot = this.outfitGroup.rotation.y - this.physics.prevRotationY;
    this.physics.prevRotationY = this.outfitGroup.rotation.y;
    
    const targetFlare = Math.min(1.0, Math.abs(deltaRot) * 25.0);
    this.physics.skirtFlare += (targetFlare - this.physics.skirtFlare) * 0.12;

    const flare = this.physics.skirtFlare;
    if (flare < 0.005) return;

    const pos = this.chimaGeo.attributes.position;
    const orig = this.originalChimaPositions;
    const time = Date.now() * 0.005;

    for (let i = 0; i < pos.count; i++) {
      const y = orig.getY(i);
      if (y < 0.4) {
        const factor = (0.4 - y) * 1.5;
        const ox = orig.getX(i);
        const oz = orig.getZ(i);
        const angle = Math.atan2(oz, ox);
        
        const flareDist = flare * 0.35 * factor;
        const flutter = Math.sin(angle * 6 + time) * 0.04 * flare * factor;

        pos.setX(i, ox + Math.cos(angle) * (flareDist + flutter));
        pos.setZ(i, oz + Math.sin(angle) * (flareDist + flutter));
      }
    }
    this.chimaGeo.computeVertexNormals();
    this.chimaGeo.attributes.position.needsUpdate = true;
  }

  // ★ 고른 비단 색상 100% 충실 반영 & 노란색 등 밝은 원단에서도 문양이 선명하게 돋보이는 텍스처 캔버스 생성
  generateFabricCanvas(baseColorHex, isJeogori = false) {
    const weave = this.state.weaveStyle;
    const pattern = isJeogori ? 'none' : this.state.patternStyle;

    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 1024;
    const ctx = canvas.getContext('2d');
    
    // 1) 고른 비단 원색 그대로 100% 채움
    const colorStr = '#' + baseColorHex.toString(16).padStart(6, '0');
    ctx.fillStyle = colorStr;
    ctx.fillRect(0, 0, 1024, 1024);

    const r = (baseColorHex >> 16) & 255;
    const g = (baseColorHex >> 8) & 255;
    const b = baseColorHex & 255;
    const isLightFabric = (0.299 * r + 0.587 * g + 0.114 * b) > 130;

    // [1단계: 직조 조직 레이어]
    if (weave === 'oxford') {
      // ★ 1번 사진 해결: [박물관] 로열 옥스퍼드 조직 (Oxford Weave)
      // 굵은 2x2 바스켓 직포 요철이 한눈에 확실히 보이도록 밝은 실타래와 입체 음영 렌더링!
      const s = 14;
      for (let x = 0; x < 1024; x += s * 2) {
        for (let y = 0; y < 1024; y += s * 2) {
          // 경사/위사 교차 하이라이트 실타래 (확실한 질감)
          ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
          ctx.fillRect(x, y, s - 1, s - 1);
          ctx.fillRect(x + s, y + s, s - 1, s - 1);

          // 실 사이의 깊은 음영 틈새 (엠보싱 입체감)
          ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
          ctx.fillRect(x + s, y, s - 1, s - 1);
          ctx.fillRect(x, y + s, s - 1, s - 1);

          // 실 표면의 비단 미세 광택선
          ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
          ctx.fillRect(x + 2, y + 2, s - 4, 2);
          ctx.fillRect(x + s + 2, y + s + 2, s - 4, 2);
        }
      }
    } else if (weave === 'herringbone') {
      // [박물관] 헤링본 조직 (Herringbone Weave: V자 사선 능직)
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.20)';
      ctx.lineWidth = 3;
      const colW = 32;
      for (let col = 0; col < 1024; col += colW * 2) {
        for (let y = 0; y < 1024; y += 16) {
          ctx.beginPath(); ctx.moveTo(col, y); ctx.lineTo(col + colW, y + 16); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(col + colW, y + 16); ctx.lineTo(col + colW * 2, y); ctx.stroke();
        }
      }
    } else if (weave === 'basket') {
      // 바구니 조직
      ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
      const s = 16;
      for (let x = 0; x < 1024; x += s * 2) {
        for (let y = 0; y < 1024; y += s * 2) {
          ctx.fillRect(x, y, s, s);
          ctx.fillRect(x + s, y + s, s, s);
        }
      }
    } else if (weave === 'matt_rib') {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
      ctx.lineWidth = 3;
      for (let y = 0; y < 1024; y += 18) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(1024, y); ctx.stroke();
      }
    } else if (weave === 'houndstooth') {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.15)';
      const s = 24;
      for (let x = 0; x < 1024; x += s * 2) {
        for (let y = 0; y < 1024; y += s * 2) {
          ctx.fillRect(x, y, s, s);
        }
      }
    } else if (weave === 'organza') {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
      for (let y = 0; y < 1024; y += 4) {
        ctx.fillRect(0, y, 1024, 1);
      }
    }

    // [2단계: 전통 문양 레이어] - 노란색 등 밝은 원단에서도 100% 또렷하게 돋보이도록 이중 윤곽선(Dual Stroke) 적용!
    const darkEdgeColor = 'rgba(28, 16, 6, 0.70)'; // 선명한 가독성을 보장하는 깊은 음영 베이스 라인
    const goldColor = '#ffd700';

    if (pattern === 'chokseok') {
      // 진주 촉석루 처마선 (노란색 원단에서도 확 띄는 선명한 금박 처마선)
      for (let x = 0; x < 1024; x += 128) {
        for (let y = 0; y < 1024; y += 128) {
          // 1단계: 짙은 음영 베이스 라인 (두께 8px)
          ctx.strokeStyle = darkEdgeColor;
          ctx.lineWidth = 8;
          ctx.beginPath();
          ctx.moveTo(x + 20, y + 90);
          ctx.quadraticCurveTo(x + 64, y + 20, x + 108, y + 90);
          ctx.stroke();

          ctx.beginPath();
          ctx.moveTo(x + 64, y + 45);
          ctx.lineTo(x + 64, y + 80);
          ctx.stroke();

          // 2단계: 찬란한 황금빛 금박 실선 (두께 4.5px)
          ctx.strokeStyle = goldColor;
          ctx.lineWidth = 4.5;
          ctx.beginPath();
          ctx.moveTo(x + 20, y + 90);
          ctx.quadraticCurveTo(x + 64, y + 20, x + 108, y + 90);
          ctx.stroke();

          ctx.beginPath();
          ctx.moveTo(x + 64, y + 45);
          ctx.lineTo(x + 64, y + 80);
          ctx.stroke();
        }
      }
    } else if (pattern === 'floral') {
      // 화려한 궁중 꽃자수
      for (let x = 60; x < 1024; x += 180) {
        for (let y = 60; y < 1024; y += 180) {
          // 외곽 음영 대비선
          ctx.strokeStyle = darkEdgeColor;
          ctx.lineWidth = 5.5;
          for (let p = 0; p < 5; p++) {
            const rad = (p * Math.PI * 2) / 5;
            ctx.beginPath();
            ctx.arc(x + Math.cos(rad) * 22, y + Math.sin(rad) * 22, 12, 0, Math.PI * 2);
            ctx.stroke();
          }

          // 꽃잎 채우기 (황금빛 + 백옥 테두리)
          ctx.fillStyle = '#ffb300';
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2.5;
          for (let p = 0; p < 5; p++) {
            const rad = (p * Math.PI * 2) / 5;
            ctx.beginPath();
            ctx.arc(x + Math.cos(rad) * 22, y + Math.sin(rad) * 22, 12, 0, Math.PI * 2);
            ctx.fill(); ctx.stroke();
          }
          ctx.beginPath(); ctx.arc(x, y, 9, 0, Math.PI * 2);
          ctx.fillStyle = '#ffffff'; ctx.fill();
        }
      }
    } else if (pattern === 'plum') {
      // 진주 매화문
      for (let x = 70; x < 1024; x += 160) {
        for (let y = 70; y < 1024; y += 160) {
          // 외곽 음영 테두리
          ctx.strokeStyle = darkEdgeColor;
          ctx.lineWidth = 5.5;
          for (let p = 0; p < 5; p++) {
            const rad = (p * Math.PI * 2) / 5;
            ctx.beginPath();
            ctx.arc(x + Math.cos(rad) * 16, y + Math.sin(rad) * 16, 12, 0, Math.PI * 2);
            ctx.stroke();
          }

          // 백색 꽃잎 & 금빛 수술
          ctx.fillStyle = '#ffffff';
          ctx.strokeStyle = '#d4af37';
          ctx.lineWidth = 2.5;
          for (let p = 0; p < 5; p++) {
            const rad = (p * Math.PI * 2) / 5;
            ctx.beginPath();
            ctx.arc(x + Math.cos(rad) * 16, y + Math.sin(rad) * 16, 12, 0, Math.PI * 2);
            ctx.fill(); ctx.stroke();
          }
          ctx.beginPath(); ctx.arc(x, y, 8, 0, Math.PI * 2);
          ctx.fillStyle = '#e65100'; ctx.fill();
        }
      }
    } else if (pattern === 'river') {
      // 남강 유려한 물결문
      for (let y = 40; y < 1024; y += 120) {
        // 음영 베이스
        ctx.strokeStyle = darkEdgeColor;
        ctx.lineWidth = 6;
        ctx.beginPath();
        for (let x = 0; x <= 1024; x += 40) {
          const cy = y + Math.sin((x / 1024) * Math.PI * 8) * 24;
          if (x === 0) ctx.moveTo(x, cy);
          else ctx.lineTo(x, cy);
        }
        ctx.stroke();

        // 금빛 물결선
        ctx.strokeStyle = '#ffd700';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        for (let x = 0; x <= 1024; x += 40) {
          const cy = y + Math.sin((x / 1024) * Math.PI * 8) * 24;
          if (x === 0) ctx.moveTo(x, cy);
          else ctx.lineTo(x, cy);
        }
        ctx.stroke();
      }
    }

    // [3단계: ★ 2번째 사진 한국 전통 문양 브러쉬 레이어]
    // 사용자가 마우스 커서로 3D 의상 위를 직접 문지른 스트로크를 고화질 전통 문양 띠로 수놓음!
    if (!isJeogori && this.state.brushStrokes && this.state.brushStrokes.length > 0) {
      this.state.brushStrokes.forEach(stroke => {
        ctx.save();
        ctx.strokeStyle = stroke.color || '#ffd700';
        ctx.fillStyle = stroke.color || '#ffd700';
        ctx.lineWidth = 4;
        ctx.shadowColor = 'rgba(0, 0, 0, 0.7)';
        ctx.shadowBlur = 6;

        const bx = stroke.x;
        const by = stroke.y;
        const bType = stroke.type;

        if (bType === 'gokdu') {
          // 1. 곡두문 브러쉬 (번개문/미로 기하학 띠문)
          const w = 40; const h = 18;
          ctx.beginPath();
          ctx.moveTo(bx - w, by - h);
          ctx.lineTo(bx, by - h);
          ctx.lineTo(bx, by);
          ctx.lineTo(bx - w/2, by);
          ctx.lineTo(bx - w/2, by + h);
          ctx.lineTo(bx + w, by + h);
          ctx.stroke();

        } else if (bType === 'soeko') {
          // 2. 쇠코결연금문 브러쉬 (구름 꽃띠)
          ctx.beginPath();
          ctx.arc(bx - 16, by, 12, Math.PI, 0, false);
          ctx.arc(bx + 16, by, 12, Math.PI, 0, false);
          ctx.arc(bx, by - 6, 16, 0, Math.PI, true);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(bx, by, 5, 0, Math.PI * 2);
          ctx.fill();

        } else if (bType === 'dolgim') {
          // 3. 돌김무늬 브러쉬 (전통 사각 회문 回 띠)
          const s = 24;
          ctx.beginPath();
          ctx.moveTo(bx - s, by + s);
          ctx.lineTo(bx - s, by - s);
          ctx.lineTo(bx + s, by - s);
          ctx.lineTo(bx + s, by + s);
          ctx.lineTo(bx - s/2, by + s);
          ctx.lineTo(bx - s/2, by);
          ctx.lineTo(bx + s/2, by);
          ctx.stroke();

        } else if (bType === 'gori') {
          // 4. 고리금문 브러쉬 (연결 고리 사슬 띠)
          ctx.lineWidth = 3.5;
          ctx.beginPath();
          ctx.arc(bx - 14, by, 16, 0, Math.PI * 2);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(bx + 14, by, 16, 0, Math.PI * 2);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(bx, by, 16, 0, Math.PI * 2);
          ctx.stroke();

        } else if (bType === 'yeoui') {
          // 5. 여의두문 브러쉬 (여의주 삼지창 구름 문양)
          ctx.beginPath();
          ctx.moveTo(bx, by - 24); // 상단 뾰족 삼지창
          ctx.quadraticCurveTo(bx + 18, by - 14, bx + 18, by);
          ctx.quadraticCurveTo(bx + 18, by + 18, bx, by + 12);
          ctx.quadraticCurveTo(bx - 18, by + 18, bx - 18, by);
          ctx.quadraticCurveTo(bx - 18, by - 14, bx, by - 24);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(bx, by + 2, 6, 0, Math.PI * 2);
          ctx.fill();

        } else {
          // 6. 구름문 브러쉬 (상서로운 비단구름)
          ctx.beginPath();
          ctx.arc(bx - 16, by + 4, 12, 0.4, Math.PI * 1.6);
          ctx.arc(bx, by - 10, 16, Math.PI * 1.1, Math.PI * 1.9);
          ctx.arc(bx + 16, by + 4, 12, Math.PI * 1.4, Math.PI * 0.6);
          ctx.quadraticCurveTo(bx, by + 14, bx - 16, by + 4);
          ctx.stroke();
        }
        ctx.restore();
      });
    }

    return canvas;
  }

  // ★ 의상 텍스처 실시간 생성 및 반영 (치마와 저고리 각각의 선택 색상 100% 충실 반영)
  updateCombinedTexture() {
    if (!this.chimaMaterial) return;

    // 1) 치마 텍스처 업데이트 (선택된 치마 색상 + 직조 + 문양 + 브러쉬)
    const chimaCanvas = this.generateFabricCanvas(this.state.chimaColor, false);
    const chimaTex = new THREE.CanvasTexture(chimaCanvas);
    chimaTex.wrapS = THREE.RepeatWrapping;
    chimaTex.wrapT = THREE.RepeatWrapping;
    chimaTex.repeat.set(3, 4);
    chimaTex.needsUpdate = true;

    this.chimaMaterial.map = chimaTex;
    this.chimaMaterial.color.setHex(0xffffff); // 텍스처 자체의 정확한 색상 그대로 렌더링
    this.chimaMaterial.needsUpdate = true;

    // 2) 저고리 텍스처 업데이트 (한복일 경우 선택된 저고리 색상 반영)
    if (this.jeogoriMaterial) {
      const jeogoriCanvas = this.generateFabricCanvas(this.state.jeogoriColor, true);
      const jeogoriTex = new THREE.CanvasTexture(jeogoriCanvas);
      jeogoriTex.wrapS = THREE.RepeatWrapping;
      jeogoriTex.wrapT = THREE.RepeatWrapping;
      jeogoriTex.repeat.set(2, 2);
      jeogoriTex.needsUpdate = true;

      this.jeogoriMaterial.map = jeogoriTex;
      this.jeogoriMaterial.color.setHex(0xffffff);
      this.jeogoriMaterial.needsUpdate = true;
    }
  }

  // 진짜 3D 입체 매듭 지오메트리
  create3DVolumetricMaedeup(type, scale = 1.0) {
    const maedeupGroup = new THREE.Group();
    const s = 0.09 * scale;

    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xd4af37,
      metalness: 0.6,
      roughness: 0.25
    });

    const pinkMat = new THREE.MeshStandardMaterial({
      color: 0xff477e,
      roughness: 0.3
    });

    const jadeMat = new THREE.MeshStandardMaterial({
      color: 0x38b2ac,
      roughness: 0.25
    });

    if (type === 'gukwa') {
      const ringGeo = new THREE.TorusGeometry(s * 1.0, s * 0.22, 16, 32);
      for (let i = 0; i < 4; i++) {
        const r = (i * Math.PI) / 4;
        const m = new THREE.Mesh(ringGeo, goldMat);
        m.rotation.z = r;
        maedeupGroup.add(m);
      }
      const tassel = new THREE.Mesh(new THREE.CylinderGeometry(s * 0.15, s * 0.08, s * 2.2, 12), goldMat);
      tassel.position.y = -s * 1.5;
      maedeupGroup.add(tassel);

    } else if (type === 'nabi') {
      const wingGeo = new THREE.TorusGeometry(s * 0.9, s * 0.18, 16, 32);
      const leftWing = new THREE.Mesh(wingGeo, pinkMat);
      leftWing.position.x = -s * 0.7; leftWing.rotation.y = 0.2;
      maedeupGroup.add(leftWing);

      const rightWing = new THREE.Mesh(wingGeo, pinkMat);
      rightWing.position.x = s * 0.7; rightWing.rotation.y = -0.2;
      maedeupGroup.add(rightWing);

      const centerSphere = new THREE.Mesh(new THREE.SphereGeometry(s * 0.32, 16, 16), pinkMat);
      maedeupGroup.add(centerSphere);

      const tassel = new THREE.Mesh(new THREE.CylinderGeometry(s * 0.12, s * 0.05, s * 2.0, 12), pinkMat);
      tassel.position.y = -s * 1.4;
      maedeupGroup.add(tassel);

    } else if (type === 'maehwa') {
      const petalGeo = new THREE.TorusGeometry(s * 0.5, s * 0.15, 12, 24);
      for (let i = 0; i < 5; i++) {
        const rad = (i * Math.PI * 2) / 5;
        const petal = new THREE.Mesh(petalGeo, jadeMat);
        petal.position.set(Math.cos(rad) * s * 0.6, Math.sin(rad) * s * 0.6, 0);
        maedeupGroup.add(petal);
      }
      const center = new THREE.Mesh(new THREE.SphereGeometry(s * 0.25, 12, 12), goldMat);
      maedeupGroup.add(center);

    } else if (type === 'ribbon') {
      const loopGeo = new THREE.TorusGeometry(s * 0.8, s * 0.2, 16, 32);
      const leftLoop = new THREE.Mesh(loopGeo, goldMat);
      leftLoop.position.x = -s * 0.6; leftLoop.rotation.z = -0.3;
      maedeupGroup.add(leftLoop);

      const rightLoop = new THREE.Mesh(loopGeo, goldMat);
      rightLoop.position.x = s * 0.6; rightLoop.rotation.z = 0.3;
      maedeupGroup.add(rightLoop);

      const centerKnot = new THREE.Mesh(new THREE.SphereGeometry(s * 0.3, 16, 16), goldMat);
      maedeupGroup.add(centerKnot);
    } else {
      const knotMesh = new THREE.Mesh(new THREE.TorusKnotGeometry(s * 0.8, s * 0.18, 64, 16), goldMat);
      maedeupGroup.add(knotMesh);
    }

    return maedeupGroup;
  }

  // 매듭 부착 - 의상 표면 바로 앞(z: +0.08)에 완벽 부착
  attachMaedeup(type, position3D) {
    const maedeupMesh = this.create3DVolumetricMaedeup(type, this.state.maedeupScale);
    maedeupMesh.position.copy(position3D);
    maedeupMesh.position.z += 0.24;

    this.outfitGroup.add(maedeupMesh);

    const names = {
      gukwa: '금빛 국화 매듭',
      nabi: '분홍 나비 매듭',
      maehwa: '청록 매화 매듭',
      dorae: '도래 매듭',
      ribbon: '클래식 비단 리본'
    };

    const item = {
      id: Date.now(),
      type: type,
      name: names[type] || '매듭 장식',
      position: position3D,
      mesh: maedeupMesh
    };

    this.state.attachedMaedeups.push(item);
    this.renderAttachedListUI();
  }

  // 원클릭 추천 위치 매듭 장식 (드래그가 어려운 사용자 편의 기능)
  attachPresetMaedeup(type, spot = 'chest') {
    let pos = new THREE.Vector3(0.06, 1.02, 0.28);
    if (spot === 'waist') pos = new THREE.Vector3(0.10, 0.72, 0.42);
    else if (spot === 'skirt') pos = new THREE.Vector3(0.35, 0.10, 0.88);

    this.attachMaedeup(type, pos);
  }

  setMaedeupScale(scale) {
    this.state.maedeupScale = scale;
    this.rebuildAttachedMaedeups();
  }

  removeMaedeup(id) {
    const idx = this.state.attachedMaedeups.findIndex(m => m.id === id);
    if (idx !== -1) {
      const item = this.state.attachedMaedeups[idx];
      this.outfitGroup.remove(item.mesh);
      this.state.attachedMaedeups.splice(idx, 1);
      this.renderAttachedListUI();
    }
  }

  rebuildAttachedMaedeups() {
    this.state.attachedMaedeups.forEach(item => {
      this.outfitGroup.remove(item.mesh);
      item.mesh = this.create3DVolumetricMaedeup(item.type, this.state.maedeupScale);
      item.mesh.position.copy(item.position);
      item.mesh.position.z += 0.24;
      this.outfitGroup.add(item.mesh);
    });
  }

  renderAttachedListUI() {
    const container = document.getElementById('attached-maedeup-box');
    if (!container) return;

    if (this.state.attachedMaedeups.length === 0) {
      container.innerHTML = '<span style="font-size: 0.72rem; color: #9fb3ab;">부착된 매듭 없음 (원하는 매듭을 드래그해 놓으세요)</span>';
      return;
    }

    container.innerHTML = this.state.attachedMaedeups.map(item => `
      <div class="maedeup-badge">
        <span>${item.name}</span>
        <button onclick="window.simulatorApp.removeMaedeup(${item.id})">✕</button>
      </div>
    `).join('');
  }

  setupDragAndDrop() {
    window.simulatorApp = this;

    const chips = document.querySelectorAll('.maedeup-chip');
    chips.forEach(chip => {
      chip.addEventListener('dragstart', (e) => {
        e.dataTransfer.setData('text/plain', chip.dataset.maedeup);
      });
    });

    this.canvas.addEventListener('dragover', (e) => e.preventDefault());

    this.canvas.addEventListener('drop', (e) => {
      e.preventDefault();
      const maedeupType = e.dataTransfer.getData('text/plain');
      if (!maedeupType) return;

      const rect = this.canvas.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      this.mouse.set(x, y);
      this.raycaster.setFromCamera(this.mouse, this.camera);

      const intersects = this.raycaster.intersectObjects(this.interactableMeshes || [this.chimaMesh]);
      if (intersects.length > 0) {
        const hitPoint = intersects[0].point;
        const localPoint = this.outfitGroup.worldToLocal(hitPoint.clone());
        this.attachMaedeup(maedeupType, localPoint);
      } else {
        this.attachMaedeup(maedeupType, new THREE.Vector3(0.06, 1.02, 0.28));
      }
    });
  }

  createFiberOpticParticles() {
    this.particles = null;
  }

  setupLighting() {
    this.ambientLight = new THREE.AmbientLight(0xffffff, 0.65);
    this.scene.add(this.ambientLight);

    this.spotLight = new THREE.SpotLight(0xfff8ee, 1.8, 20, Math.PI / 3.5, 0.4, 1);
    this.spotLight.position.set(3.0, 4.5, 3.8);
    this.scene.add(this.spotLight);

    this.fillLight = new THREE.DirectionalLight(0xfff0dd, 0.75);
    this.fillLight.position.set(-2.0, 2.0, 3.5);
    this.scene.add(this.fillLight);

    // 내부 광원은 과도한 빛 번짐(블리칭)을 막기 위해 은은한 0.1 포인트로 정밀 조율
    this.internalLight = new THREE.PointLight(this.state.chimaColor, 0.1, 4.0);
    this.internalLight.position.set(0.55, 0.6, 0.2);
    this.scene.add(this.internalLight);

    this.rimLight = new THREE.DirectionalLight(0x70b090, 0.55);
    this.rimLight.position.set(0.55, 3.0, -3.5);
    this.scene.add(this.rimLight);
  }

  // 의상 스타일 전환 (서양 드레스일 때 저고리 색상 칸 숨김)
  setOutfitStyle(style) {
    this.state.outfitStyle = style;
    this.buildOutfit();
    const label = document.getElementById('val-style');
    if (label) {
      label.innerText = style === 'hanbok' ? '전통 모던 한복 (저고리+치마)' : '서양 이브닝 드레스';
    }

    const partToggle = document.getElementById('part-color-toggle-box');
    if (partToggle) {
      if (style === 'dress') {
        partToggle.classList.add('hidden');
        this.state.colorTarget = 'chima';
      } else {
        partToggle.classList.remove('hidden');
      }
    }
  }

  setColor(hex, name) {
    if (this.state.colorTarget === 'chima' || this.state.outfitStyle === 'dress') {
      this.state.chimaColor = hex;
      this.state.chimaColorName = name;
      if (this.internalLight) this.internalLight.color.setHex(hex);
      const chimaLabel = document.getElementById('val-color-chima');
      if (chimaLabel) chimaLabel.innerText = name;
    } else {
      this.state.jeogoriColor = hex;
      this.state.jeogoriColorName = name;
      const jeogoriLabel = document.getElementById('val-color-jeogori');
      if (jeogoriLabel) jeogoriLabel.innerText = name;
    }
    // 고른 비단 색상을 캔버스 텍스처에 100% 실시간 반영
    this.updateCombinedTexture();
  }

  setWeaveStyle(weave) {
    this.state.weaveStyle = weave;
    const names = {
      smooth: '단색 매끄러운 비단 (Smooth Silk)',
      organza: '진주 노방 오간자 (은은한 실크)',
      oxford: '로열 옥스퍼드 조직 (Oxford Weave)',
      basket: '바구니 조직 (Basket Weave)',
      matt_rib: '매트 골 조직 (Matt Rib Weave)',
      houndstooth: '하운드투스 조직 (Houndstooth)',
      herringbone: '헤링본 조직 (Herringbone Weave)'
    };
    const fabricLabel = document.getElementById('val-fabric');
    if (fabricLabel) fabricLabel.innerText = names[weave] || '궁중 비단';
    this.updateCombinedTexture();
  }

  // ★ 2번째 사진: 한국 전통 문양 6종 데칼 텍스처 생성기
  getBrushTexture(type, colorHex) {
    if (!this.brushTextureCache) this.brushTextureCache = {};
    const key = `${type}_${colorHex}`;
    if (this.brushTextureCache[key]) return this.brushTextureCache[key];

    const cv = document.createElement('canvas');
    cv.width = 128;
    cv.height = 128;
    const ctx = cv.getContext('2d');
    ctx.clearRect(0, 0, 128, 128);

    ctx.strokeStyle = colorHex || '#ffd700';
    ctx.fillStyle = colorHex || '#ffd700';
    ctx.lineWidth = 5;
    ctx.shadowColor = 'rgba(0, 0, 0, 0.8)';
    ctx.shadowBlur = 6;

    const cx = 64; const cy = 64;

    if (type === 'gokdu') {
      // 1. 곡두문 (번개문 기하학 띠문)
      ctx.beginPath();
      ctx.moveTo(20, 36); ctx.lineTo(64, 36); ctx.lineTo(64, 64);
      ctx.lineTo(40, 64); ctx.lineTo(40, 92); ctx.lineTo(108, 92);
      ctx.stroke();

    } else if (type === 'soeko') {
      // 2. 쇠코결연금문 (구름 꽃띠)
      ctx.beginPath();
      ctx.arc(38, 64, 22, Math.PI, 0, false);
      ctx.arc(90, 64, 22, Math.PI, 0, false);
      ctx.arc(64, 52, 28, 0, Math.PI, true);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(64, 64, 8, 0, Math.PI * 2);
      ctx.fill();

    } else if (type === 'dolgim') {
      // 3. 돌김무늬 (전통 회문 回 사각 띠문)
      ctx.beginPath();
      ctx.moveTo(24, 104); ctx.lineTo(24, 24); ctx.lineTo(104, 24);
      ctx.lineTo(104, 104); ctx.lineTo(52, 104); ctx.lineTo(52, 60); ctx.lineTo(76, 60);
      ctx.stroke();

    } else if (type === 'gori') {
      // 4. 고리금문 (사슬 고리 띠문)
      ctx.lineWidth = 4.5;
      ctx.beginPath(); ctx.arc(38, 64, 26, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(90, 64, 26, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(64, 64, 26, 0, Math.PI * 2); ctx.stroke();

    } else if (type === 'yeoui') {
      // 5. 여의두문 (여의주 삼지창 구름 문양)
      ctx.beginPath();
      ctx.moveTo(64, 20); // 상단 뾰족
      ctx.quadraticCurveTo(98, 38, 98, 64);
      ctx.quadraticCurveTo(98, 100, 64, 90);
      ctx.quadraticCurveTo(30, 100, 30, 64);
      ctx.quadraticCurveTo(30, 38, 64, 20);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(64, 68, 10, 0, Math.PI * 2);
      ctx.fill();

    } else {
      // 6. 구름문 (상서로운 비단구름)
      ctx.beginPath();
      ctx.arc(36, 72, 18, 0.4, Math.PI * 1.6);
      ctx.arc(64, 48, 24, Math.PI * 1.1, Math.PI * 1.9);
      ctx.arc(92, 72, 18, Math.PI * 1.4, Math.PI * 0.6);
      ctx.quadraticCurveTo(64, 92, 36, 72);
      ctx.stroke();
    }

    const tex = new THREE.CanvasTexture(cv);
    this.brushTextureCache[key] = tex;
    return tex;
  }

  // ★ 3D 의상 표면에 직접 전통 문양 데칼 부착 (100% 확실한 실시간 렌더링)
  addBrushDecal(point, normal) {
    if (!this.brushMeshGroup) return;

    const bType = this.state.activeBrush;
    const bColor = this.state.brushColor;
    const tex = this.getBrushTexture(bType, bColor);

    const mat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      depthTest: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      side: THREE.DoubleSide
    });

    const decalGeo = new THREE.PlaneGeometry(0.18, 0.18);
    const decalMesh = new THREE.Mesh(decalGeo, mat);

    // 표면 법선 방향으로 살짝 띄워 Z-fighting 완전 방지
    const offsetPoint = point.clone().add(normal.clone().multiplyScalar(0.012));
    const localPoint = this.outfitGroup.worldToLocal(offsetPoint);
    decalMesh.position.copy(localPoint);

    // 표면을 바라보도록 회전 정렬
    const target = localPoint.clone().add(normal);
    decalMesh.lookAt(target);

    // 랜덤 미세 회전으로 자연스러운 수작업 자수 느낌 연출
    decalMesh.rotateZ((Math.random() - 0.5) * 0.2);

    this.brushMeshGroup.add(decalMesh);

    // 최대 150개 데칼 보관하여 성능 최적화
    if (this.brushMeshGroup.children.length > 150) {
      const oldest = this.brushMeshGroup.children[0];
      this.brushMeshGroup.remove(oldest);
    }
  }

  // ★ 브러쉬 모드 켜기/끄기
  setBrushMode(enabled) {
    this.state.isBrushMode = enabled;
    const btn = document.getElementById('btn-toggle-brush-mode');
    if (enabled) {
      if (btn) {
        btn.classList.add('active');
        btn.innerHTML = '🖌️ 문양 그리기 켜짐 (의상에 슥슥 문지르세요! - 클릭 시 회전 모드)';
        btn.style.background = 'linear-gradient(135deg, #d4af37, #9b7810)';
        btn.style.color = '#0d1b17';
        btn.style.boxShadow = '0 0 15px rgba(212, 175, 55, 0.4)';
      }
      if (this.controls) this.controls.enabled = false; // 회전 멈추고 드로잉에만 집중!
      this.canvas.style.cursor = 'crosshair';
    } else {
      if (btn) {
        btn.classList.remove('active');
        btn.innerHTML = '🖌️ 전통 문양 브러쉬 켜기 (클릭 시 그리기 모드)';
        btn.style.background = 'rgba(255, 255, 255, 0.08)';
        btn.style.color = '#c0d3cb';
        btn.style.boxShadow = 'none';
      }
      if (this.controls) this.controls.enabled = true; // 360도 회전 복귀
      this.canvas.style.cursor = 'grab';
    }
  }

  // ★ 2번째 사진: 전통 문양 브러쉬 6종 마우스 드로잉 인터랙션 리스너
  setupBrushDrawing() {
    let isDrawing = false;
    let lastAdd = 0;

    const tryDraw = (e) => {
      if (!this.state.isBrushMode) return;

      const rect = this.canvas.getBoundingClientRect();
      const clientX = e.clientX || (e.touches && e.touches[0].clientX);
      const clientY = e.clientY || (e.touches && e.touches[0].clientY);
      if (!clientX || !clientY) return;

      const x = ((clientX - rect.left) / rect.width) * 2 - 1;
      const y = -((clientY - rect.top) / rect.height) * 2 + 1;

      this.mouse.set(x, y);
      this.raycaster.setFromCamera(this.mouse, this.camera);

      const targets = this.interactableMeshes || [this.chimaMesh];
      const intersects = this.raycaster.intersectObjects(targets);

      if (intersects.length > 0) {
        const hit = intersects[0];
        const normal = hit.face ? hit.face.normal.clone().applyQuaternion(hit.object.quaternion) : new THREE.Vector3(0, 0, 1);
        
        const now = Date.now();
        if (now - lastAdd > 50) {
          lastAdd = now;
          this.addBrushDecal(hit.point, normal);
        }
      }
    };

    this.canvas.addEventListener('mousedown', (e) => {
      if (this.state.isBrushMode && e.button === 0) {
        isDrawing = true;
        tryDraw(e);
      }
    });

    this.canvas.addEventListener('mousemove', (e) => {
      if (isDrawing) {
        tryDraw(e);
      }
    });

    window.addEventListener('mouseup', () => {
      isDrawing = false;
    });

    // 터치 지원
    this.canvas.addEventListener('touchstart', (e) => {
      if (this.state.isBrushMode) {
        isDrawing = true;
        tryDraw(e.touches[0]);
      }
    });

    this.canvas.addEventListener('touchmove', (e) => {
      if (isDrawing && e.touches.length === 1) {
        tryDraw(e.touches[0]);
      }
    });

    window.addEventListener('touchend', () => {
      isDrawing = false;
    });

    // 기본 브러쉬 모드는 OFF(회전 모드)로 설정: 쓰고 싶을 때 클릭하여 켬
    this.setBrushMode(false);
  }

  clearBrush() {
    if (this.brushMeshGroup) {
      while (this.brushMeshGroup.children.length > 0) {
        this.brushMeshGroup.remove(this.brushMeshGroup.children[0]);
      }
    }
    this.state.brushStrokes = [];
    this.updateCombinedTexture();
  }

  setPatternStyle(pattern) {
    this.state.patternStyle = pattern;
    const names = {
      none: '문양 없음 (순수 직조 솔리드)',
      floral: '전시 비단 은은한 꽃자수',
      chokseok: '진주 촉석루 처마선',
      plum: '진주 매화문'
    };
    const label = document.getElementById('val-pattern');
    if (label) label.innerText = names[pattern] || pattern;
    this.updateCombinedTexture();
  }

  cycleLighting() {
    if (this.state.lightingMode === 'studio') {
      this.state.lightingMode = 'bright';
      this.renderer.toneMappingExposure = 1.25;
      this.ambientLight.intensity = 0.85;
      this.spotLight.intensity = 2.2;
      this.internalLight.intensity = 0.15;
      document.getElementById('btn-lighting-text').innerText = '조명: 런웨이 하이라이트';
    } else if (this.state.lightingMode === 'bright') {
      this.state.lightingMode = 'night';
      this.renderer.toneMappingExposure = 0.95;
      this.ambientLight.intensity = 0.35;
      this.spotLight.intensity = 1.2;
      this.internalLight.intensity = 0.8;
      document.getElementById('btn-lighting-text').innerText = '조명: 미디어아트 야간';
    } else {
      this.state.lightingMode = 'studio';
      this.renderer.toneMappingExposure = 1.05;
      this.ambientLight.intensity = 0.65;
      this.spotLight.intensity = 1.8;
      this.internalLight.intensity = 0.1;
      document.getElementById('btn-lighting-text').innerText = '조명: 박물관 갤러리';
    }
  }

  toggleAutoRotate() {
    this.state.isAutoRotate = !this.state.isAutoRotate;
    const btn = document.getElementById('btn-rotate');
    if (this.state.isAutoRotate) btn?.classList.add('active');
    else btn?.classList.remove('active');
  }

  resetZoom() {
    const isMobile = window.innerWidth <= 768;
    const centerX = isMobile ? 0 : 0.55;
    this.camera.position.set(centerX, isMobile ? 0.75 : 0.85, isMobile ? 4.8 : 4.4);
    if (this.controls) this.controls.target.set(centerX, isMobile ? 0.45 : 0.55, 0);
  }

  // ★ 룩북 캡처 (비율 왜곡 & 색상 손실 없는 1:1 스튜디오 화보 렌더링)
  captureLookbook() {
    const exportCanvas = document.createElement('canvas');
    exportCanvas.width = 900;
    exportCanvas.height = 1200;
    const ctx = exportCanvas.getContext('2d');

    // 1) 고급스러운 진주실크 갤러리 배경 그라디언트
    const bgGrad = ctx.createLinearGradient(0, 0, 0, 1200);
    bgGrad.addColorStop(0, '#091814');
    bgGrad.addColorStop(0.5, '#0f241e');
    bgGrad.addColorStop(1, '#071310');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, 900, 1200);

    // 은은한 골드 프레임 테두리
    ctx.strokeStyle = 'rgba(212, 175, 55, 0.45)';
    ctx.lineWidth = 2;
    ctx.strokeRect(20, 20, 860, 1160);

    // 2) 3D 의상 슬롯 규격 (800 x 850)
    const slotX = 50;
    const slotY = 120;
    const slotW = 800;
    const slotH = 850;

    // 슬롯 배경 스튜디오 방사형 스포트라이트
    const spotGrad = ctx.createRadialGradient(slotX + slotW / 2, slotY + slotH / 2, 40, slotX + slotW / 2, slotY + slotH / 2, 420);
    spotGrad.addColorStop(0, 'rgba(40, 85, 68, 0.45)');
    spotGrad.addColorStop(1, 'rgba(9, 24, 20, 0)');
    ctx.fillStyle = spotGrad;
    ctx.fillRect(slotX, slotY, slotW, slotH);

    let snapDataUrl;

    if (!this.isFallback && this.renderer && this.scene && this.camera) {
      // ★ 비율 왜곡 방지 핵심: 슬롯 비율(800:850)과 100% 일치하는 고해상도(1600x1700) 전용 렌더!
      // 사용자 현재 카메라 & 오브젝트 상태 백업
      const origCamPos = this.camera.position.clone();
      const origCamAspect = this.camera.aspect;
      const origCamFov = this.camera.fov;
      const origTarget = this.controls ? this.controls.target.clone() : new THREE.Vector3();
      const origOutfitPos = this.outfitGroup ? this.outfitGroup.position.clone() : new THREE.Vector3();
      const origOutfitRot = this.outfitGroup ? this.outfitGroup.rotation.clone() : new THREE.Euler();
      const origPedestalPos = this.pedestalGroup ? this.pedestalGroup.position.clone() : new THREE.Vector3();
      const origGlowPos = this.glowMesh ? this.glowMesh.position.clone() : new THREE.Vector3();

      // 룩북 중앙 정렬 & 우아한 12도 화보 앵글
      if (this.outfitGroup) {
        this.outfitGroup.position.set(0, 0, 0);
        this.outfitGroup.rotation.set(0, -0.20, 0);
      }
      if (this.pedestalGroup) {
        this.pedestalGroup.position.set(0, 0, 0);
      }
      if (this.glowMesh) {
        this.glowMesh.position.set(0, 0.75, -1.8);
      }

      // 카메라를 룩북 슬롯 비율(800:850)에 맞추고 전신이 온전히 잡히도록 정밀 세팅
      this.camera.aspect = slotW / slotH;
      this.camera.position.set(0, 0.48, 3.75);
      this.camera.updateProjectionMatrix();
      if (this.controls) this.controls.target.set(0, 0.42, 0);

      // 2x 슈퍼샘플링 렌더 (1600 x 1700)
      this.renderer.setSize(slotW * 2, slotH * 2, false);
      this.renderer.render(this.scene, this.camera);
      snapDataUrl = this.renderer.domElement.toDataURL('image/png');

      // ★ 즉시 사용자의 메인 뷰포트 상태로 100% 원상 복구!
      const mainW = this.container.clientWidth;
      const mainH = this.container.clientHeight || (window.innerHeight - 68);
      this.renderer.setSize(mainW, mainH, false);
      this.camera.aspect = mainW / mainH;
      this.camera.fov = origCamFov;
      this.camera.position.copy(origCamPos);
      this.camera.updateProjectionMatrix();

      if (this.outfitGroup) {
        this.outfitGroup.position.copy(origOutfitPos);
        this.outfitGroup.rotation.copy(origOutfitRot);
      }
      if (this.pedestalGroup) {
        this.pedestalGroup.position.copy(origPedestalPos);
      }
      if (this.glowMesh) {
        this.glowMesh.position.copy(origGlowPos);
      }
      if (this.controls) {
        this.controls.target.copy(origTarget);
      }
      this.renderer.render(this.scene, this.camera);

    } else {
      snapDataUrl = this.canvas.toDataURL('image/png');
    }

    const img = new Image();
    img.onload = () => {
      // 3D 스냅샷을 비율 깨짐 없이 1:1 슬롯에 정확하게 그리기
      ctx.drawImage(img, slotX, slotY, slotW, slotH);

      // 상단 브랜드 타이틀
      ctx.fillStyle = '#d4af37';
      ctx.font = 'bold 22px Pretendard, sans-serif';
      ctx.fillText('JINJU SILK MUSEUM', 60, 68);

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 32px Pretendard, sans-serif';
      ctx.fillText('실크 아뜰리에 3D 가상 피팅 룩북', 60, 106);

      // 하단 스펙 카드 박스
      ctx.fillStyle = 'rgba(12, 28, 23, 0.92)';
      ctx.strokeStyle = 'rgba(212, 175, 55, 0.45)';
      ctx.lineWidth = 1.5;
      if (ctx.roundRect) {
        ctx.beginPath();
        ctx.roundRect(50, 990, 800, 160, [14]);
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.fillRect(50, 990, 800, 160);
        ctx.strokeRect(50, 990, 800, 160);
      }

      ctx.fillStyle = '#d4af37';
      ctx.font = 'bold 20px Pretendard, sans-serif';
      const styleName = this.state.outfitStyle === 'hanbok' ? '전통 모던 한복 세트' : '서양 이브닝 드레스';
      const maedeupNames = this.state.attachedMaedeups.map(m => m.name).join(', ') || '전통 나비 고름 매듭';
      ctx.fillText(`스타일: ${styleName} | 매듭: ${maedeupNames}`, 80, 1032);

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 18px Pretendard, sans-serif';
      ctx.fillText(`치마: ${this.state.chimaColorName} | 저고리: ${this.state.jeogoriColorName}`, 80, 1070);

      ctx.fillStyle = '#a0aec0';
      ctx.font = '15px Pretendard, sans-serif';
      const fabricName = document.getElementById('val-fabric')?.innerText || '로열 옥스퍼드 조직';
      const laceStatus = this.state.hasLace ? '치마 밑단 크로셰 레이스 트림 적용' : '클래식 실크 헴라인';
      ctx.fillText(`직조 조직: ${fabricName} | 레이스: ${laceStatus}`, 80, 1106);

      ctx.fillStyle = '#d4af37';
      ctx.font = '13px Pretendard, sans-serif';
      ctx.fillText('🏛️ 진주실크박물관 디지털 아카이브 (Jinju Silk Heritage Platform)', 80, 1134);

      const finalUrl = exportCanvas.toDataURL('image/png');
      const modalImg = document.getElementById('lookbook-preview-img');
      modalImg.src = finalUrl;

      const downloadLink = document.getElementById('lookbook-download-btn');
      downloadLink.href = finalUrl;
      downloadLink.download = `Jinju_Silk_Lookbook_${Date.now()}.png`;

      document.getElementById('lookbook-modal').style.display = 'flex';
    };
    img.src = snapDataUrl;
  }

  bindEvents() {
    document.querySelectorAll('.style-toggle-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        document.querySelectorAll('.style-toggle-btn').forEach(b => b.classList.remove('active'));
        e.currentTarget.classList.add('active');
        this.setOutfitStyle(e.currentTarget.dataset.style);
      });
    });

    document.querySelectorAll('.part-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        document.querySelectorAll('.part-btn').forEach(b => b.classList.remove('active'));
        e.currentTarget.classList.add('active');
        this.state.colorTarget = e.currentTarget.dataset.target;
      });
    });

    document.querySelectorAll('.color-dot').forEach(dot => {
      dot.addEventListener('click', (e) => {
        document.querySelectorAll('.color-dot').forEach(d => d.classList.remove('active'));
        e.currentTarget.classList.add('active');
        const hex = parseInt(e.currentTarget.dataset.color, 16);
        const name = e.currentTarget.dataset.name;
        this.setColor(hex, name);
      });
    });

    document.getElementById('select-weave')?.addEventListener('change', (e) => {
      this.setWeaveStyle(e.target.value);
    });

    document.getElementById('select-pattern')?.addEventListener('change', (e) => {
      this.setPatternStyle(e.target.value);
    });

    document.getElementById('slider-maedeup-scale')?.addEventListener('input', (e) => {
      const scale = parseFloat(e.target.value);
      document.getElementById('maedeup-scale-val').innerText = `${Math.round(scale * 100)}%`;
      this.setMaedeupScale(scale);
    });

    // 추천 위치 원클릭 부착 이벤트
    document.querySelectorAll('.preset-maedeup-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const type = e.currentTarget.dataset.maedeup;
        const spot = e.currentTarget.dataset.spot;
        this.attachPresetMaedeup(type, spot);
      });
    });

    // ★ 브러쉬 모드 켜기/끄기 대형 토글 버튼 이벤트
    document.getElementById('btn-toggle-brush-mode')?.addEventListener('click', () => {
      this.setBrushMode(!this.state.isBrushMode);
    });

    // ★ 레이스 온/오프 토글 이벤트
    document.getElementById('toggle-lace')?.addEventListener('change', (e) => {
      this.setLace(e.target.checked);
    });

    // ★ 전통 문양 브러쉬 선택 이벤트
    document.querySelectorAll('.brush-chip-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        document.querySelectorAll('.brush-chip-btn').forEach(b => b.classList.remove('active'));
        e.currentTarget.classList.add('active');
        this.state.activeBrush = e.currentTarget.dataset.brush;
      });
    });

    // ★ 브러쉬 색상 선택 이벤트
    document.querySelectorAll('.brush-color-dot').forEach(dot => {
      dot.addEventListener('click', (e) => {
        document.querySelectorAll('.brush-color-dot').forEach(d => d.classList.remove('active'));
        e.currentTarget.classList.add('active');
        this.state.brushColor = e.currentTarget.dataset.brushColor;
      });
    });

    // ★ 브러쉬 지우기 이벤트
    document.getElementById('btn-clear-brush')?.addEventListener('click', () => {
      this.clearBrush();
    });

    document.getElementById('btn-rotate')?.addEventListener('click', () => this.toggleAutoRotate());
    document.getElementById('btn-zoom')?.addEventListener('click', () => this.resetZoom());
    document.getElementById('btn-lighting')?.addEventListener('click', () => this.cycleLighting());
    document.getElementById('btn-save-lookbook')?.addEventListener('click', () => this.captureLookbook());
  }

  onWindowResize() {
    if (this.isFallback) return;
    const width = this.container.clientWidth;
    const height = this.container.clientHeight;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);

    // 모바일 vs 데스크톱 전환 시 모델 및 카메라 중심 동적 업데이트
    const isMobile = window.innerWidth <= 768;
    const centerX = isMobile ? 0 : 0.55;

    if (this.outfitGroup) this.outfitGroup.position.x = centerX;
    if (this.pedestalGroup) {
      this.pedestalGroup.children.forEach(mesh => mesh.position.x = centerX);
    }
    if (this.glowMesh) this.glowMesh.position.x = centerX;
    if (this.controls) this.controls.target.set(centerX, isMobile ? 0.45 : 0.55, 0);
  }

  animate() {
    if (this.isFallback) return;
    requestAnimationFrame(() => this.animate());

    if (this.state.isAutoRotate && this.outfitGroup) {
      this.outfitGroup.rotation.y += 0.005;
    }

    this.updateDynamicSkirtPhysics();

    if (this.controls) {
      this.controls.update();
    }

    this.renderer.render(this.scene, this.camera);
  }
}

window.SilkSimulator = SilkSimulator;
