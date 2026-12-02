import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import {
  Canvas,
  FabricImage,
  FabricText,
  Line,
  Point,
  Rect,
  StaticCanvas,
  Textbox,
  util,
} from 'fabric';
import {
  EXPORT_DPI,
  EXPORT_MULTIPLIER,
  SHIRT_HEIGHT,
  SHIRT_WIDTH,
  VIEW_CROP,
  ZONES,
  getShirtImagePath,
  getZoneById,
  getZoneFrameStroke,
  getZonesForSide,
  isBlackShirt,
} from './studioConfig.js';
import {
  CUSTOM_PROPS,
  clampObjectToZone,
  computeObjectMetrics,
  doesObjectOverlapZone,
  findZoneForObject,
  isUserDesignObject,
} from './studioHelpers.js';

const MAX_HISTORY = 40;
const SNAP_ANGLE_THRESHOLD = 5;
const SNAP_CENTER_THRESHOLD = 8;

function applyStudioControls(obj) {
  obj.set({
    originX: 'center',
    originY: 'center',
    lockUniScaling: true,
    transparentCorners: false,
    cornerColor: '#38bdf8',
    cornerStrokeColor: '#0f172a',
    borderColor: '#38bdf8',
    cornerSize: 10,
    cornerStyle: 'circle',
    padding: 4,
  });
  if (typeof obj.setControlsVisibility === 'function') {
    obj.setControlsVisibility({
      ml: false,
      mr: false,
      mt: false,
      mb: false,
    });
  }
}

function loadImageWithCors(url) {
  return FabricImage.fromURL(url, { crossOrigin: 'anonymous' });
}

const StudioCanvas = forwardRef(function StudioCanvas(
  {
    activeSide,
    shirtColor,
    zoomPct,
    onZoomChange,
    isPanMode,
    isPreview,
    onSelectionChange,
    onSideDesignChange,
    onHistoryChange,
    onStatusHint,
    onDropImageFile,
  },
  ref,
) {
  const wrapRef = useRef(null);
  const canvasElRef = useRef(null);
  const fabricRef = useRef(null);

  const [isDragOver, setIsDragOver] = useState(false);

  const stageSizeRef = useRef({ width: 640, height: 640 });
  const panOffsetRef = useRef({ x: 0, y: 0 });
  const isPanningDragRef = useRef(false);
  const lastPanPointerRef = useRef({ x: 0, y: 0 });

  // Lưu trạng thái serialized của từng mặt ('front' | 'back')
  const sideDesignsRef = useRef({ front: [], back: [] });
  const historyRef = useRef({
    front: { stack: [[]], index: 0 },
    back: { stack: [[]], index: 0 },
  });
  const isRestoringRef = useRef(false);

  // Refs giữ giá trị props mới nhất cho event handlers trong Fabric
  const activeSideRef = useRef(activeSide);
  const prevSideRef = useRef(activeSide);
  const shirtColorRef = useRef(shirtColor);
  const zoomPctRef = useRef(zoomPct);
  const isPanModeRef = useRef(isPanMode);
  const isPreviewRef = useRef(isPreview);

  const callbacksRef = useRef({
    onZoomChange,
    onSelectionChange,
    onSideDesignChange,
    onHistoryChange,
    onStatusHint,
    onDropImageFile,
  });

  useEffect(() => {
    callbacksRef.current = {
      onZoomChange,
      onSelectionChange,
      onSideDesignChange,
      onHistoryChange,
      onStatusHint,
      onDropImageFile,
    };
  }, [
    onZoomChange,
    onSelectionChange,
    onSideDesignChange,
    onHistoryChange,
    onStatusHint,
    onDropImageFile,
  ]);

  useEffect(() => {
    shirtColorRef.current = shirtColor;
  }, [shirtColor]);

  useEffect(() => {
    zoomPctRef.current = zoomPct;
  }, [zoomPct]);

  useEffect(() => {
    isPanModeRef.current = isPanMode;
  }, [isPanMode]);

  useEffect(() => {
    isPreviewRef.current = isPreview;
  }, [isPreview]);

  const emitHistoryState = useCallback((side) => {
    const h = historyRef.current[side];
    callbacksRef.current.onHistoryChange?.({
      canUndo: h.index > 0,
      canRedo: h.index < h.stack.length - 1,
    });
  }, []);

  const syncSideFlags = useCallback(() => {
    const canvas = fabricRef.current;
    if (!canvas) return;
    const currentSide = activeSideRef.current;
    const currentObjs = canvas.getObjects().filter(isUserDesignObject);
    const otherSide = currentSide === 'front' ? 'back' : 'front';
    const otherObjs = sideDesignsRef.current[otherSide] || [];

    callbacksRef.current.onSideDesignChange?.({
      front: currentSide === 'front' ? currentObjs.length > 0 : otherObjs.length > 0,
      back: currentSide === 'back' ? currentObjs.length > 0 : otherObjs.length > 0,
    });
  }, []);

  const serializeCurrentSide = useCallback(() => {
    const canvas = fabricRef.current;
    if (!canvas) return [];
    return canvas
      .getObjects()
      .filter(isUserDesignObject)
      .map((obj) => obj.toObject(CUSTOM_PROPS));
  }, []);

  const updateZoneOverlays = useCallback(() => {
    const canvas = fabricRef.current;
    if (!canvas) return;

    const preview = isPreviewRef.current;
    const side = activeSideRef.current;
    const userObjs = canvas.getObjects().filter(isUserDesignObject);
    const zones = getZonesForSide(side);

    canvas.getObjects().forEach((obj) => {
      if (obj.auraSystemRole === 'zone-frame') {
        obj.set('visible', !preview);
      } else if (obj.auraSystemRole === 'zone-label') {
        const zone = zones.find((z) => z.id === obj.auraZoneRef);
        const hasAny = zone ? userObjs.some((u) => doesObjectOverlapZone(u, zone)) : false;
        obj.set('visible', !preview && !hasAny);
      }
    });

    // Giữ khung vùng in và đường gióng lên trên cùng để luôn nhìn rõ ranh giới
    canvas.getObjects().forEach((obj) => {
      if (obj.auraSystemRole === 'zone-frame' || obj.auraSystemRole === 'zone-label') {
        canvas.bringObjectToFront(obj);
      }
    });
    canvas.getObjects().forEach((obj) => {
      if (obj.auraSystemRole === 'snap-guide') {
        canvas.bringObjectToFront(obj);
      }
    });

    canvas.requestRenderAll();
  }, []);

  const pushHistory = useCallback(() => {
    if (isRestoringRef.current) return;
    const side = activeSideRef.current;
    const snapshot = serializeCurrentSide();
    sideDesignsRef.current[side] = snapshot;

    const hist = historyRef.current[side];
    const nextStack = hist.stack.slice(0, hist.index + 1);
    nextStack.push(snapshot);
    if (nextStack.length > MAX_HISTORY) {
      nextStack.shift();
    }
    hist.stack = nextStack;
    hist.index = nextStack.length - 1;

    emitHistoryState(side);
    syncSideFlags();
    updateZoneOverlays();
  }, [emitHistoryState, serializeCurrentSide, syncSideFlags, updateZoneOverlays]);

  const emitSelection = useCallback(() => {
    const canvas = fabricRef.current;
    if (!canvas) {
      callbacksRef.current.onSelectionChange?.(null);
      return;
    }
    const active = canvas.getActiveObject();
    if (!active || !isUserDesignObject(active)) {
      callbacksRef.current.onSelectionChange?.(null);
      return;
    }
    const metrics = computeObjectMetrics(
      active,
      activeSideRef.current,
      isBlackShirt(shirtColorRef.current),
    );
    callbacksRef.current.onSelectionChange?.(metrics);
  }, []);

  const clampToAssignedZone = useCallback((obj, side = activeSideRef.current) => {
    if (!obj || !isUserDesignObject(obj)) return null;
    const zone = findZoneForObject(obj, side);
    obj.set({
      auraSide: zone.side,
      auraZoneId: zone.id,
    });
    clampObjectToZone(obj, zone);
    return zone;
  }, []);

  const applyViewportTransform = useCallback(() => {
    const canvas = fabricRef.current;
    if (!canvas) return;

    const { width: stageW, height: stageH } = stageSizeRef.current;
    if (!stageW || !stageH) return;

    const padX = 28;
    const padY = 20;
    const fitScale = Math.min(
      Math.max(0.15, (stageW - padX) / VIEW_CROP.width),
      Math.max(0.15, (stageH - padY) / VIEW_CROP.height),
    );
    const scale = fitScale * (zoomPctRef.current / 100);
    const cropCenterX = VIEW_CROP.x + VIEW_CROP.width / 2;
    const cropCenterY = VIEW_CROP.y + VIEW_CROP.height / 2;

    const tx = stageW / 2 - cropCenterX * scale + panOffsetRef.current.x;
    const ty = stageH / 2 - cropCenterY * scale + panOffsetRef.current.y;

    canvas.setViewportTransform([scale, 0, 0, scale, tx, ty]);
    canvas.requestRenderAll();
  }, []);

  const hideSnapGuides = useCallback(() => {
    const canvas = fabricRef.current;
    if (!canvas) return;
    canvas.getObjects().forEach((o) => {
      if (o.auraSystemRole === 'snap-guide') {
        o.set('visible', false);
      }
    });
    canvas.requestRenderAll();
  }, []);

  const rebuildZoneOverlays = useCallback(
    (side) => {
      const canvas = fabricRef.current;
      if (!canvas) return;

      const toRemove = canvas
        .getObjects()
        .filter((o) => o.auraSystemRole === 'zone-frame' || o.auraSystemRole === 'zone-label');
      if (toRemove.length) {
        canvas.remove(...toRemove);
      }

      const zones = getZonesForSide(side);
      const frameStroke = getZoneFrameStroke(shirtColorRef.current);
      zones.forEach((zone) => {
        const rect = new Rect({
          left: zone.x,
          top: zone.y,
          width: zone.w,
          height: zone.h,
          originX: 'left',
          originY: 'top',
          fill: 'transparent',
          stroke: frameStroke,
          strokeWidth: 2,
          strokeDashArray: [6, 4],
          strokeUniform: true,
          selectable: false,
          evented: false,
          excludeFromExport: true,
          auraSystemRole: 'zone-frame',
          auraZoneRef: zone.id,
        });

        const label = new FabricText(`${zone.label} · ${zone.sizeLabel}`, {
          left: zone.x + 6,
          top: zone.y + 6,
          originX: 'left',
          originY: 'top',
          fontSize: 12,
          fontFamily: "'DM Sans', sans-serif",
          fontWeight: '600',
          fill: '#e2e8f0',
          backgroundColor: 'rgba(15, 23, 42, 0.72)',
          padding: 4,
          selectable: false,
          evented: false,
          excludeFromExport: true,
          auraSystemRole: 'zone-label',
          auraZoneRef: zone.id,
        });

        canvas.add(rect, label);
      });

      updateZoneOverlays();
    },
    [updateZoneOverlays],
  );

  const loadShirtBackground = useCallback(async (color, side) => {
    const canvas = fabricRef.current;
    if (!canvas) return;
    const url = getShirtImagePath(color, side);
    try {
      const img = await loadImageWithCors(url);
      if (!fabricRef.current) return;
      img.set({
        left: 0,
        top: 0,
        originX: 'left',
        originY: 'top',
        scaleX: SHIRT_WIDTH / (img.width || SHIRT_WIDTH),
        scaleY: SHIRT_HEIGHT / (img.height || SHIRT_HEIGHT),
        selectable: false,
        evented: false,
      });
      canvas.backgroundImage = img;
      canvas.requestRenderAll();
    } catch {
      // Nếu thiếu ảnh áo, giữ nền trống để không sập canvas
    }
  }, []);

  const restoreUserObjects = useCallback(
    async (serializedObjects) => {
      const canvas = fabricRef.current;
      if (!canvas) return;

      isRestoringRef.current = true;
      try {
        const existingUserObjs = canvas.getObjects().filter(isUserDesignObject);
        if (existingUserObjs.length) {
          canvas.remove(...existingUserObjs);
        }
        canvas.discardActiveObject();

        if (Array.isArray(serializedObjects) && serializedObjects.length > 0) {
          const revived = await util.enlivenObjects(serializedObjects);
          revived.forEach((obj) => {
            applyStudioControls(obj);
            clampToAssignedZone(obj, activeSideRef.current);
            if (isPreviewRef.current) {
              obj.set({ selectable: false, evented: false });
            }
            canvas.add(obj);
          });
        }
      } finally {
        isRestoringRef.current = false;
        updateZoneOverlays();
        emitSelection();
        syncSideFlags();
      }
    },
    [clampToAssignedZone, emitSelection, syncSideFlags, updateZoneOverlays],
  );

  // Khởi tạo Fabric Canvas lần đầu
  useEffect(() => {
    const el = canvasElRef.current;
    const wrap = wrapRef.current;
    if (!el || !wrap) return;

    const initW = Math.max(280, wrap.clientWidth || 640);
    const initH = Math.max(220, wrap.clientHeight || 520);
    stageSizeRef.current = { width: initW, height: initH };

    const canvas = new Canvas(el, {
      width: initW,
      height: initH,
      preserveObjectStacking: true,
      selection: false,
      backgroundColor: 'transparent',
    });
    fabricRef.current = canvas;

    // Tạo 2 đường gióng tâm màu xanh lá (ẩn mặc định)
    const guideV = new Line([0, 0, 0, SHIRT_HEIGHT], {
      stroke: '#22c55e',
      strokeWidth: 1.5,
      strokeDashArray: [4, 4],
      strokeUniform: true,
      selectable: false,
      evented: false,
      visible: false,
      excludeFromExport: true,
      auraSystemRole: 'snap-guide',
      auraGuideAxis: 'x',
    });
    const guideH = new Line([0, 0, SHIRT_WIDTH, 0], {
      stroke: '#22c55e',
      strokeWidth: 1.5,
      strokeDashArray: [4, 4],
      strokeUniform: true,
      selectable: false,
      evented: false,
      visible: false,
      excludeFromExport: true,
      auraSystemRole: 'snap-guide',
      auraGuideAxis: 'y',
    });
    canvas.add(guideV, guideH);

    rebuildZoneOverlays(activeSideRef.current);
    loadShirtBackground(shirtColorRef.current, activeSideRef.current);
    applyViewportTransform();
    emitHistoryState(activeSideRef.current);

    const showGuide = (axis, pos, zone) => {
      const target = canvas
        .getObjects()
        .find((o) => o.auraSystemRole === 'snap-guide' && o.auraGuideAxis === axis);
      if (!target) return;
      if (axis === 'x') {
        target.set({ x1: pos, y1: zone.y, x2: pos, y2: zone.y + zone.h, visible: true });
      } else {
        target.set({ x1: zone.x, y1: pos, x2: zone.x + zone.w, y2: pos, visible: true });
      }
      canvas.bringObjectToFront(target);
    };

    const hideGuide = (axis) => {
      const target = canvas
        .getObjects()
        .find((o) => o.auraSystemRole === 'snap-guide' && o.auraGuideAxis === axis);
      if (target) target.set('visible', false);
    };

    canvas.on('object:moving', (e) => {
      const obj = e.target;
      if (!obj || !isUserDesignObject(obj)) return;

      const zone = clampToAssignedZone(obj, activeSideRef.current);
      if (!zone) return;

      const zoneCx = zone.x + zone.w / 2;
      const zoneCy = zone.y + zone.h / 2;
      let center = obj.getCenterPoint();

      if (Math.abs(center.x - zoneCx) <= SNAP_CENTER_THRESHOLD) {
        obj.setPositionByOrigin(new Point(zoneCx, center.y), 'center', 'center');
        showGuide('x', zoneCx, zone);
      } else {
        hideGuide('x');
      }

      center = obj.getCenterPoint();
      if (Math.abs(center.y - zoneCy) <= SNAP_CENTER_THRESHOLD) {
        obj.setPositionByOrigin(new Point(center.x, zoneCy), 'center', 'center');
        showGuide('y', zoneCy, zone);
      } else {
        hideGuide('y');
      }

      clampObjectToZone(obj, zone);
      emitSelection();
    });

    canvas.on('object:scaling', (e) => {
      if (e.target && isUserDesignObject(e.target)) {
        clampToAssignedZone(e.target, activeSideRef.current);
      }
      emitSelection();
    });

    canvas.on('object:rotating', (e) => {
      const obj = e.target;
      if (!obj || !isUserDesignObject(obj)) return;
      const normalized = ((obj.angle % 360) + 360) % 360;
      const snapAngles = [0, 90, 180, 270, 360];
      for (const targetAngle of snapAngles) {
        if (Math.abs(normalized - targetAngle) <= SNAP_ANGLE_THRESHOLD) {
          obj.set('angle', targetAngle === 360 ? 0 : targetAngle);
          break;
        }
      }
      clampToAssignedZone(obj, activeSideRef.current);
      emitSelection();
    });

    canvas.on('object:modified', (e) => {
      hideSnapGuides();
      if (e.target && isUserDesignObject(e.target)) {
        clampToAssignedZone(e.target, activeSideRef.current);
      }
      pushHistory();
      emitSelection();
    });

    canvas.on('text:changed', (e) => {
      if (e.target && isUserDesignObject(e.target)) {
        clampToAssignedZone(e.target, activeSideRef.current);
      }
      emitSelection();
    });

    canvas.on('text:editing:exited', (e) => {
      if (e.target && isUserDesignObject(e.target)) {
        clampToAssignedZone(e.target, activeSideRef.current);
      }
      pushHistory();
      emitSelection();
    });

    canvas.on('selection:created', () => {
      emitSelection();
      callbacksRef.current.onStatusHint?.(
        'Kéo để di chuyển · Giữ góc để đổi cỡ · Mũi tên để nhích (Shift = 10 px) · Ctrl+D nhân bản · Delete xoá',
      );
    });

    canvas.on('selection:updated', () => {
      emitSelection();
    });

    canvas.on('selection:cleared', () => {
      emitSelection();
      callbacksRef.current.onStatusHint?.(
        'Kéo ảnh từ máy thả vào áo hoặc dán Ctrl+V · Ctrl + lăn chuột để thu phóng',
      );
    });

    // Kéo khung nhìn khi bật nút Bàn tay
    canvas.on('mouse:down', (opt) => {
      if (!isPanModeRef.current || isPreviewRef.current) return;
      isPanningDragRef.current = true;
      const ev = opt.e;
      lastPanPointerRef.current = {
        x: ev.clientX ?? ev.touches?.[0]?.clientX ?? 0,
        y: ev.clientY ?? ev.touches?.[0]?.clientY ?? 0,
      };
    });

    canvas.on('mouse:move', (opt) => {
      if (!isPanningDragRef.current) return;
      const ev = opt.e;
      const cx = ev.clientX ?? ev.touches?.[0]?.clientX ?? 0;
      const cy = ev.clientY ?? ev.touches?.[0]?.clientY ?? 0;
      const dx = cx - lastPanPointerRef.current.x;
      const dy = cy - lastPanPointerRef.current.y;
      lastPanPointerRef.current = { x: cx, y: cy };
      panOffsetRef.current = {
        x: panOffsetRef.current.x + dx,
        y: panOffsetRef.current.y + dy,
      };
      applyViewportTransform();
    });

    canvas.on('mouse:up', () => {
      isPanningDragRef.current = false;
      hideSnapGuides();
    });

    // Ctrl + lăn chuột để zoom 50–300%
    canvas.on('mouse:wheel', (opt) => {
      const ev = opt.e;
      if (!ev.ctrlKey && !ev.metaKey) return;
      ev.preventDefault();
      ev.stopPropagation();
      const step = ev.deltaY < 0 ? 10 : -10;
      const next = Math.min(300, Math.max(50, zoomPctRef.current + step));
      callbacksRef.current.onZoomChange?.(next);
    });

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(280, Math.floor(entry.contentRect.width));
        const h = Math.max(220, Math.floor(entry.contentRect.height));
        stageSizeRef.current = { width: w, height: h };
        canvas.setDimensions({ width: w, height: h });
        applyViewportTransform();
      }
    });
    resizeObserver.observe(wrap);

    return () => {
      resizeObserver.disconnect();
      canvas.dispose();
      fabricRef.current = null;
    };
  }, [
    applyViewportTransform,
    clampToAssignedZone,
    emitHistoryState,
    emitSelection,
    hideSnapGuides,
    loadShirtBackground,
    pushHistory,
    rebuildZoneOverlays,
  ]);

  // Đổi mặt trước / mặt sau
  useEffect(() => {
    const prevSide = prevSideRef.current;
    if (prevSide === activeSide) return;

    const canvas = fabricRef.current;
    if (canvas) {
      sideDesignsRef.current[prevSide] = serializeCurrentSide();
    }

    activeSideRef.current = activeSide;
    prevSideRef.current = activeSide;
    panOffsetRef.current = { x: 0, y: 0 };

    rebuildZoneOverlays(activeSide);
    loadShirtBackground(shirtColorRef.current, activeSide);
    restoreUserObjects(sideDesignsRef.current[activeSide] || []);
    emitHistoryState(activeSide);
    applyViewportTransform();
  }, [
    activeSide,
    applyViewportTransform,
    emitHistoryState,
    loadShirtBackground,
    rebuildZoneOverlays,
    restoreUserObjects,
    serializeCurrentSide,
  ]);

  // Đổi màu áo: cập nhật màu khung nét đứt và kiểm tra/kẹp lại các đối tượng trong vùng
  useEffect(() => {
    loadShirtBackground(shirtColor, activeSideRef.current);
    const canvas = fabricRef.current;
    if (canvas) {
      const frameStroke = getZoneFrameStroke(shirtColor);
      canvas.getObjects().forEach((obj) => {
        if (obj.auraSystemRole === 'zone-frame') {
          obj.set('stroke', frameStroke);
        } else if (isUserDesignObject(obj)) {
          clampToAssignedZone(obj, activeSideRef.current);
        }
      });
      canvas.requestRenderAll();
    }
    emitSelection();
  }, [shirtColor, loadShirtBackground, clampToAssignedZone, emitSelection]);

  // Đổi zoom %
  useEffect(() => {
    applyViewportTransform();
  }, [zoomPct, applyViewportTransform]);

  // Bật / tắt chế độ Bàn tay
  useEffect(() => {
    const canvas = fabricRef.current;
    if (!canvas) return;
    const interactive = !isPanMode && !isPreview;
    canvas.selection = false;
    canvas.defaultCursor = isPanMode ? 'grab' : 'default';
    canvas.getObjects().forEach((obj) => {
      if (isUserDesignObject(obj)) {
        obj.set({ selectable: interactive, evented: interactive });
      }
    });
    if (isPanMode) {
      canvas.discardActiveObject();
      emitSelection();
    }
    canvas.requestRenderAll();
  }, [isPanMode, isPreview, emitSelection]);

  // Bật / tắt chế độ Xem trước (ẩn khung vùng in & tay cầm)
  useEffect(() => {
    const canvas = fabricRef.current;
    if (!canvas) return;
    if (isPreview) {
      canvas.discardActiveObject();
      hideSnapGuides();
      emitSelection();
    }
    const interactive = !isPreview && !isPanModeRef.current;
    canvas.selection = false;
    canvas.getObjects().forEach((obj) => {
      if (isUserDesignObject(obj)) {
        obj.set({ selectable: interactive, evented: interactive });
      }
    });
    updateZoneOverlays();
  }, [isPreview, emitSelection, hideSnapGuides, updateZoneOverlays]);

  const placeObjectInZone = useCallback(
    (obj, zone, { offsetIfOccupied = false } = {}) => {
      const canvas = fabricRef.current;
      if (!canvas) return;

      let targetX = zone.x + zone.w / 2;
      let targetY = zone.y + zone.h / 2;

      if (offsetIfOccupied) {
        const existingInZone = canvas
          .getObjects()
          .filter((o) => isUserDesignObject(o) && o.auraZoneId === zone.id);
        if (existingInZone.length > 0) {
          const step = ((existingInZone.length - 1) % 4) + 1;
          targetX += step * 16;
          targetY += step * 16;
        }
      }

      obj.set({
        left: targetX,
        top: targetY,
        auraSide: zone.side,
        auraZoneId: zone.id,
      });
      applyStudioControls(obj);
      clampObjectToZone(obj, zone);
      canvas.add(obj);
      canvas.setActiveObject(obj);
      obj.setCoords();

      pushHistory();
      emitSelection();
    },
    [emitSelection, pushHistory],
  );

  const performUndo = useCallback(async () => {
    const side = activeSideRef.current;
    const hist = historyRef.current[side];
    if (hist.index <= 0) return;
    hist.index -= 1;
    const snapshot = hist.stack[hist.index];
    sideDesignsRef.current[side] = snapshot;
    await restoreUserObjects(snapshot);
    emitHistoryState(side);
  }, [emitHistoryState, restoreUserObjects]);

  const performRedo = useCallback(async () => {
    const side = activeSideRef.current;
    const hist = historyRef.current[side];
    if (hist.index >= hist.stack.length - 1) return;
    hist.index += 1;
    const snapshot = hist.stack[hist.index];
    sideDesignsRef.current[side] = snapshot;
    await restoreUserObjects(snapshot);
    emitHistoryState(side);
  }, [emitHistoryState, restoreUserObjects]);

  const performDuplicate = useCallback(async () => {
    const canvas = fabricRef.current;
    if (!canvas) return;
    const active = canvas.getActiveObject();
    if (!active || !isUserDesignObject(active)) return;

    const cloned = await active.clone(CUSTOM_PROPS);
    cloned.set({
      left: (active.left || 0) + 18,
      top: (active.top || 0) + 18,
      auraId: `aura-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    });
    applyStudioControls(cloned);
    clampToAssignedZone(cloned, activeSideRef.current);
    canvas.add(cloned);
    canvas.setActiveObject(cloned);
    cloned.setCoords();
    pushHistory();
    emitSelection();
  }, [clampToAssignedZone, emitSelection, pushHistory]);

  const performDelete = useCallback(() => {
    const canvas = fabricRef.current;
    if (!canvas) return;
    const active = canvas.getActiveObject();
    if (!active || !isUserDesignObject(active)) return;

    canvas.remove(active);
    canvas.discardActiveObject();
    pushHistory();
    emitSelection();
  }, [emitSelection, pushHistory]);

  const performFlipHorizontal = useCallback(() => {
    const canvas = fabricRef.current;
    if (!canvas) return;
    const active = canvas.getActiveObject();
    if (!active || !isUserDesignObject(active)) return;

    active.set('flipX', !active.flipX);
    clampToAssignedZone(active, activeSideRef.current);
    canvas.requestRenderAll();
    pushHistory();
    emitSelection();
  }, [clampToAssignedZone, emitSelection, pushHistory]);

  // Phím tắt: Ctrl+Z, Ctrl+D, Delete, mũi tên (Shift = 10 px)
  useEffect(() => {
    const handleKeyDown = (e) => {
      const tag = document.activeElement?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;

      const canvas = fabricRef.current;
      if (!canvas || isPreviewRef.current) return;

      const active = canvas.getActiveObject();
      if (active && active.isEditing) return;

      const isMod = e.ctrlKey || e.metaKey;

      if (isMod && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          performRedo();
        } else {
          performUndo();
        }
        return;
      }

      if (isMod && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        performRedo();
        return;
      }

      if (isMod && e.key.toLowerCase() === 'd') {
        if (active && isUserDesignObject(active)) {
          e.preventDefault();
          performDuplicate();
        }
        return;
      }

      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (active && isUserDesignObject(active)) {
          e.preventDefault();
          performDelete();
        }
        return;
      }

      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
        if (!active || !isUserDesignObject(active)) return;
        e.preventDefault();
        const step = e.shiftKey ? 10 : 1;
        if (e.key === 'ArrowUp') active.set('top', (active.top || 0) - step);
        if (e.key === 'ArrowDown') active.set('top', (active.top || 0) + step);
        if (e.key === 'ArrowLeft') active.set('left', (active.left || 0) - step);
        if (e.key === 'ArrowRight') active.set('left', (active.left || 0) + step);
        clampToAssignedZone(active, activeSideRef.current);
        canvas.requestRenderAll();
        pushHistory();
        emitSelection();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [clampToAssignedZone, emitSelection, performDelete, performDuplicate, performRedo, performUndo, pushHistory]);

  useImperativeHandle(
    ref,
    () => ({
      async addTemplateImage({ url, templateId, templateName, templateType, isDark }) {
        const canvas = fabricRef.current;
        if (!canvas) return;
        const side = activeSideRef.current;
        const normalizedType = templateType === 'LOGO' ? 'LOGO' : 'MAU_LON';
        const zone =
          normalizedType === 'LOGO'
            ? side === 'back'
              ? ZONES.back.logo
              : ZONES.front.logo
            : side === 'back'
              ? ZONES.back.big
              : ZONES.front.big;

        // Thay thế mẫu cũ cùng loại trong vùng đó
        const toReplace = canvas
          .getObjects()
          .filter(
            (o) =>
              isUserDesignObject(o) &&
              o.auraKind === 'template' &&
              o.auraZoneId === zone.id &&
              o.auraTemplateType === normalizedType,
          );
        if (toReplace.length > 0) {
          canvas.remove(...toReplace);
        }

        const img = await loadImageWithCors(url);
        const natW = img.width || 200;
        const natH = img.height || 200;
        const fillRatio = normalizedType === 'MAU_LON' ? 0.8 : 0.88;
        const maxW = zone.w * fillRatio;
        const maxH = zone.h * fillRatio;
        const fitRatio = Math.min(maxW / natW, maxH / natH);

        img.set({
          scaleX: fitRatio,
          scaleY: fitRatio,
          auraId: `tpl-${templateId}-${Date.now()}`,
          auraKind: 'template',
          auraTemplateId: Number(templateId) || null,
          auraTemplateName: templateName || 'Mẫu AURA',
          auraTemplateType: normalizedType,
          auraIsDark: Boolean(isDark),
          auraNaturalW: natW,
          auraNaturalH: natH,
        });

        placeObjectInZone(img, zone, { offsetIfOccupied: false });
      },

      async addUploadedImage({ dataUrl, name, isDark }) {
        const side = activeSideRef.current;
        const zone = side === 'back' ? ZONES.back.big : ZONES.front.big;
        const img = await loadImageWithCors(dataUrl);
        const natW = img.width || 200;
        const natH = img.height || 200;
        const maxW = zone.w * 0.82;
        const maxH = zone.h * 0.82;
        const fitRatio = Math.min(maxW / natW, maxH / natH);

        img.set({
          scaleX: fitRatio,
          scaleY: fitRatio,
          auraId: `upload-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          auraKind: 'upload',
          auraTemplateName: name || 'Ảnh tải lên',
          auraIsDark: Boolean(isDark),
          auraNaturalW: natW,
          auraNaturalH: natH,
        });

        placeObjectInZone(img, zone, { offsetIfOccupied: true });
      },

      addTextObject({ text, color }) {
        const clean = String(text || '').trim();
        if (!clean) return;
        const side = activeSideRef.current;
        const zone = side === 'back' ? ZONES.back.big : ZONES.front.big;

        const textbox = new Textbox(clean, {
          width: zone.w * 0.84,
          fontSize: 32,
          fontFamily: "'DM Sans', Arial, sans-serif",
          fontWeight: '700',
          fill: color || '#ffffff',
          textAlign: 'center',
          splitByGrapheme: false,
          auraId: `text-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          auraKind: 'text',
          auraTemplateName: clean.slice(0, 28),
          auraIsDark: false,
        });

        placeObjectInZone(textbox, zone, { offsetIfOccupied: true });
      },

      flipHorizontal: performFlipHorizontal,
      duplicateSelected: performDuplicate,
      deleteSelected: performDelete,
      undo: performUndo,
      redo: performRedo,
      resetPan() {
        panOffsetRef.current = { x: 0, y: 0 };
        applyViewportTransform();
      },

      async exportDesignData() {
        const canvas = fabricRef.current;
        if (canvas) {
          sideDesignsRef.current[activeSideRef.current] = serializeCurrentSide();
        }

        const sides = ['front', 'back'];
        const previewImages = { front: null, back: null };
        const printZones = [];
        const usedTemplates = [];
        let hasAnyCustom = false;

        for (const side of sides) {
          const objsData = sideDesignsRef.current[side] || [];
          const hasContent = objsData.length > 0;
          if (hasContent) {
            hasAnyCustom = true;
          }

          // 1. Tạo ảnh xem trước cho từng mặt (crop gọn vào áo)
          const previewCanvas = new StaticCanvas(null, {
            width: VIEW_CROP.width,
            height: VIEW_CROP.height,
            backgroundColor: 'transparent',
          });

          try {
            const shirtUrl = getShirtImagePath(shirtColorRef.current, side);
            try {
              const shirtImg = await loadImageWithCors(shirtUrl);
              shirtImg.set({
                left: 0,
                top: 0,
                originX: 'left',
                originY: 'top',
                scaleX: SHIRT_WIDTH / (shirtImg.width || SHIRT_WIDTH),
                scaleY: SHIRT_HEIGHT / (shirtImg.height || SHIRT_HEIGHT),
              });
              previewCanvas.backgroundImage = shirtImg;
            } catch {
              // Bỏ qua nếu ảnh áo không tải được
            }

            let revived = [];
            if (hasContent) {
              revived = await util.enlivenObjects(objsData);
              revived.forEach((o) => {
                clampObjectToZone(o, findZoneForObject(o, side));
                previewCanvas.add(o);
              });
            }

            previewCanvas.setViewportTransform([1, 0, 0, 1, -VIEW_CROP.x, -VIEW_CROP.y]);
            previewCanvas.renderAll();
            previewImages[side] = previewCanvas.toDataURL({
              format: 'png',
              multiplier: 0.75,
            });
          } finally {
            previewCanvas.dispose();
          }

          if (!hasContent) continue;

          // Thu thập thông tin template/text/upload trên mặt này
          for (const raw of objsData) {
            usedTemplates.push({
              side,
              zoneId: raw.auraZoneId || (side === 'back' ? ZONES.back.big.id : ZONES.front.big.id),
              kind: raw.auraKind || 'upload',
              templateId: raw.auraTemplateId || null,
              templateName: raw.auraTemplateName || 'Thiết kế tùy chỉnh',
              templateType: raw.auraTemplateType || null,
            });
          }

          // 2. Xuất PNG nền trong suốt 150 DPI cho từng vùng in có nội dung
          const sideZones = getZonesForSide(side);
          const revivedForZones = await util.enlivenObjects(objsData);
          revivedForZones.forEach((o) => {
            clampObjectToZone(o, findZoneForObject(o, side));
          });

          for (const zone of sideZones) {
            const objsInZone = revivedForZones.filter((o) => doesObjectOverlapZone(o, zone));
            if (objsInZone.length === 0) continue;

            const exportW = Math.round(zone.w * EXPORT_MULTIPLIER);
            const exportH = Math.round(zone.h * EXPORT_MULTIPLIER);
            const zoneCanvas = new StaticCanvas(null, {
              width: exportW,
              height: exportH,
              backgroundColor: 'transparent',
            });

            try {
              const clonedForExport = await Promise.all(
                objsInZone.map((o) => o.clone(CUSTOM_PROPS)),
              );
              clonedForExport.forEach((o) => zoneCanvas.add(o));
              zoneCanvas.setViewportTransform([
                EXPORT_MULTIPLIER,
                0,
                0,
                EXPORT_MULTIPLIER,
                -zone.x * EXPORT_MULTIPLIER,
                -zone.y * EXPORT_MULTIPLIER,
              ]);
              zoneCanvas.renderAll();
              const pngDataUrl = zoneCanvas.toDataURL({ format: 'png' });

              printZones.push({
                zoneId: zone.id,
                side,
                label: zone.label,
                widthCm: zone.widthCm,
                heightCm: zone.heightCm,
                dpi: EXPORT_DPI,
                widthPx: exportW,
                heightPx: exportH,
                dataUrl: pngDataUrl,
              });
            } finally {
              zoneCanvas.dispose();
            }
          }
        }

        // Lọc thông tin template đầu tiên (nếu có) để giữ tương thích schema cũ
        const zonesWithLabels = printZones.map((pz) => getZoneById(pz.zoneId)?.label || pz.label);

        return {
          hasAnyCustom,
          previewImages,
          printZones,
          usedTemplates,
          zoneLabels: [...new Set(zonesWithLabels)],
        };
      },
    }),
    [
      applyViewportTransform,
      performDelete,
      performDuplicate,
      performFlipHorizontal,
      performRedo,
      performUndo,
      placeObjectInZone,
      serializeCurrentSide,
    ],
  );

  const handleDragOver = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isPreview) {
      setIsDragOver(true);
    }
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
    if (isPreview) return;
    const file = e.dataTransfer?.files?.[0];
    if (file) {
      callbacksRef.current.onDropImageFile?.(file);
    }
  };

  return (
    <div
      ref={wrapRef}
      className={`sc-stage-wrap ${isPanMode ? 'is-pan' : ''} ${isDragOver ? 'is-dragover' : ''} ${isPreview ? 'is-preview' : ''}`}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      <canvas ref={canvasElRef} className="sc-canvas" />
      {isDragOver && (
        <div className="sc-drop-overlay" aria-hidden="true">
          <span>Thả ảnh PNG / JPG / WEBP vào vùng in</span>
        </div>
      )}
    </div>
  );
});

export default StudioCanvas;
