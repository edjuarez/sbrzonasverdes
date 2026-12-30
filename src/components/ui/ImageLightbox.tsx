import {
  useEffect,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { createPortal } from "react-dom";
import {
  FiChevronLeft,
  FiChevronRight,
  FiRotateCcw,
  FiX,
  FiZoomIn,
  FiZoomOut,
} from "react-icons/fi";

const MIN_ZOOM = 1;
const MAX_ZOOM = 4;
const ZOOM_STEP = 0.5;
const DOUBLE_CLICK_ZOOM = 2;

export interface ImageLightboxItem {
  id: string;
  src: string;
  alt: string;
  title?: string | null;
  description?: string | null;
}

interface ImageLightboxProps {
  image: ImageLightboxItem;
  index: number;
  total: number;
  onClose: () => void;
  onPrevious: () => void;
  onNext: () => void;
}

interface ZoomState {
  imageId: string;
  scale: number;
  x: number;
  y: number;
}

interface PointerPoint {
  x: number;
  y: number;
}

interface PanState {
  pointerId: number;
  startX: number;
  startY: number;
  offsetX: number;
  offsetY: number;
  scale: number;
}

interface PinchState {
  distance: number;
  scale: number;
  x: number;
  y: number;
  midX: number;
  midY: number;
  baseCenterX: number;
  baseCenterY: number;
}

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

function clampOffset(
  x: number,
  y: number,
  scale: number,
  image: HTMLImageElement,
  stage: HTMLElement,
) {
  const maxX = Math.max(
    0,
    (image.offsetWidth * scale - stage.clientWidth) / 2,
  );
  const maxY = Math.max(
    0,
    (image.offsetHeight * scale - stage.clientHeight) / 2,
  );

  return {
    x: clamp(x, -maxX, maxX),
    y: clamp(y, -maxY, maxY),
  };
}

function getZoomedOffset(
  current: Pick<ZoomState, "scale" | "x" | "y">,
  nextScale: number,
  clientX: number,
  clientY: number,
  image: HTMLImageElement,
  stage: HTMLElement,
) {
  const rect = image.getBoundingClientRect();
  const baseCenterX = rect.left + rect.width / 2 - current.x;
  const baseCenterY = rect.top + rect.height / 2 - current.y;
  const pointerX = clientX - baseCenterX;
  const pointerY = clientY - baseCenterY;
  const ratio = nextScale / current.scale;

  return clampOffset(
    pointerX - (pointerX - current.x) * ratio,
    pointerY - (pointerY - current.y) * ratio,
    nextScale,
    image,
    stage,
  );
}

export default function ImageLightbox({
  image,
  index,
  total,
  onClose,
  onPrevious,
  onNext,
}: ImageLightboxProps) {
  const [zoomState, setZoomState] = useState<ZoomState>(() => ({
    imageId: image.id,
    scale: 1,
    x: 0,
    y: 0,
  }));
  const stageRef = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const pointersRef = useRef<Map<number, PointerPoint>>(new Map());
  const panRef = useRef<PanState | null>(null);
  const pinchRef = useRef<PinchState | null>(null);
  const activeZoom: ZoomState =
    zoomState.imageId === image.id
      ? zoomState
      : { imageId: image.id, scale: 1, x: 0, y: 0 };
  const scale = activeZoom.scale;
  const hasMultipleImages = total > 1;
  const hasCaption = Boolean(image.title || image.description);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }

      if (event.key === "ArrowRight") {
        onNext();
      }

      if (event.key === "ArrowLeft") {
        onPrevious();
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [onClose, onNext, onPrevious]);

  useEffect(() => {
    pointersRef.current.clear();
    panRef.current = null;
    pinchRef.current = null;
  }, [image.id]);

  useEffect(() => {
    const stage = stageRef.current;

    if (!stage) {
      return;
    }

    const handleWheel = (event: WheelEvent) => {
      event.preventDefault();

      if (event.deltaY === 0) {
        return;
      }

      const imageElement = imageRef.current;

      if (!imageElement) {
        return;
      }

      const direction = event.deltaY < 0 ? 1 : -1;

      setZoomState((currentState) => {
        const current =
          currentState.imageId === image.id
            ? currentState
            : { imageId: image.id, scale: 1, x: 0, y: 0 };
        const nextScale = clamp(
          current.scale + direction * ZOOM_STEP,
          MIN_ZOOM,
          MAX_ZOOM,
        );

        if (nextScale === current.scale) {
          return current;
        }

        const offset = getZoomedOffset(
          current,
          nextScale,
          event.clientX,
          event.clientY,
          imageElement,
          stage,
        );

        return {
          imageId: image.id,
          scale: nextScale,
          x: offset.x,
          y: offset.y,
        };
      });
    };

    stage.addEventListener("wheel", handleWheel, { passive: false });

    return () => stage.removeEventListener("wheel", handleWheel);
  }, [image.id]);

  const zoomAtPoint = (
    nextScale: number,
    clientX: number,
    clientY: number,
  ) => {
    const imageElement = imageRef.current;
    const stage = stageRef.current;

    if (!imageElement || !stage) {
      return;
    }

    setZoomState((currentState) => {
      const current =
        currentState.imageId === image.id
          ? currentState
          : { imageId: image.id, scale: 1, x: 0, y: 0 };
      const targetScale = clamp(nextScale, MIN_ZOOM, MAX_ZOOM);

      if (targetScale === current.scale) {
        return current;
      }

      const offset = getZoomedOffset(
        current,
        targetScale,
        clientX,
        clientY,
        imageElement,
        stage,
      );

      return {
        imageId: image.id,
        scale: targetScale,
        x: offset.x,
        y: offset.y,
      };
    });
  };

  const zoomFromCenter = (nextScale: number) => {
    const stage = stageRef.current;

    if (!stage) {
      return;
    }

    const rect = stage.getBoundingClientRect();

    zoomAtPoint(
      nextScale,
      rect.left + rect.width / 2,
      rect.top + rect.height / 2,
    );
  };

  const resetZoom = () => {
    setZoomState({ imageId: image.id, scale: 1, x: 0, y: 0 });
  };

  const handleDoubleClick = (event: ReactMouseEvent<HTMLElement>) => {
    event.stopPropagation();

    if (activeZoom.scale > MIN_ZOOM) {
      resetZoom();
      return;
    }

    zoomAtPoint(DOUBLE_CLICK_ZOOM, event.clientX, event.clientY);
  };

  const handlePointerDown = (event: ReactPointerEvent<HTMLElement>) => {
    if (event.pointerType === "mouse" && event.button !== 0) {
      return;
    }

    const target = event.currentTarget;

    if (!target.hasPointerCapture(event.pointerId)) {
      target.setPointerCapture(event.pointerId);
    }

    pointersRef.current.set(event.pointerId, {
      x: event.clientX,
      y: event.clientY,
    });

    if (pointersRef.current.size === 1) {
      pinchRef.current = null;
      panRef.current = {
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        offsetX: activeZoom.x,
        offsetY: activeZoom.y,
        scale: activeZoom.scale,
      };
      return;
    }

    if (pointersRef.current.size === 2) {
      const [first, second] = Array.from(pointersRef.current.values());
      const rect = imageRef.current?.getBoundingClientRect();

      pinchRef.current = {
        distance: Math.max(
          1,
          Math.hypot(first.x - second.x, first.y - second.y),
        ),
        scale: activeZoom.scale,
        x: activeZoom.x,
        y: activeZoom.y,
        midX: (first.x + second.x) / 2,
        midY: (first.y + second.y) / 2,
        baseCenterX: rect
          ? rect.left + rect.width / 2 - activeZoom.x
          : 0,
        baseCenterY: rect
          ? rect.top + rect.height / 2 - activeZoom.y
          : 0,
      };
      panRef.current = null;
    }
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLElement>) => {
    if (!pointersRef.current.has(event.pointerId)) {
      return;
    }

    pointersRef.current.set(event.pointerId, {
      x: event.clientX,
      y: event.clientY,
    });

    const imageElement = imageRef.current;
    const stage = stageRef.current;

    if (!imageElement || !stage) {
      return;
    }

    if (pointersRef.current.size >= 2 && pinchRef.current) {
      const [first, second] = Array.from(pointersRef.current.values());
      const pinch = pinchRef.current;
      const distance = Math.max(
        1,
        Math.hypot(first.x - second.x, first.y - second.y),
      );
      const nextScale = clamp(
        pinch.scale * (distance / pinch.distance),
        MIN_ZOOM,
        MAX_ZOOM,
      );
      const midX = (first.x + second.x) / 2;
      const midY = (first.y + second.y) / 2;
      const contentX =
        (pinch.midX - pinch.baseCenterX - pinch.x) / pinch.scale;
      const contentY =
        (pinch.midY - pinch.baseCenterY - pinch.y) / pinch.scale;
      const offset = clampOffset(
        midX - pinch.baseCenterX - contentX * nextScale,
        midY - pinch.baseCenterY - contentY * nextScale,
        nextScale,
        imageElement,
        stage,
      );

      setZoomState({
        imageId: image.id,
        scale: nextScale,
        x: offset.x,
        y: offset.y,
      });
      return;
    }

    if (pointersRef.current.size === 1 && panRef.current) {
      const pan = panRef.current;

      if (pan.pointerId !== event.pointerId || pan.scale <= MIN_ZOOM) {
        return;
      }

      const offset = clampOffset(
        pan.offsetX + event.clientX - pan.startX,
        pan.offsetY + event.clientY - pan.startY,
        pan.scale,
        imageElement,
        stage,
      );

      setZoomState({
        imageId: image.id,
        scale: pan.scale,
        x: offset.x,
        y: offset.y,
      });
    }
  };

  const handlePointerEnd = (event: ReactPointerEvent<HTMLElement>) => {
    if (!pointersRef.current.has(event.pointerId)) {
      return;
    }

    pointersRef.current.delete(event.pointerId);
    const target = event.currentTarget;

    if (target.hasPointerCapture(event.pointerId)) {
      target.releasePointerCapture(event.pointerId);
    }

    if (pointersRef.current.size < 2) {
      pinchRef.current = null;
    }

    if (pointersRef.current.size === 0) {
      panRef.current = null;
      return;
    }

    const [remainingId, remaining] = Array.from(
      pointersRef.current.entries(),
    )[0];

    panRef.current = {
      pointerId: remainingId,
      startX: remaining.x,
      startY: remaining.y,
      offsetX: activeZoom.x,
      offsetY: activeZoom.y,
      scale: activeZoom.scale,
    };
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center overflow-hidden bg-black/95"
      role="dialog"
      aria-modal="true"
      aria-label="Vista ampliada de imagen"
      onClick={onClose}
    >
      <div
        className="absolute left-4 top-4 z-20 flex items-center gap-2"
        onClick={(event) => event.stopPropagation()}
      >
        <button
          type="button"
          onClick={() => zoomFromCenter(activeZoom.scale - ZOOM_STEP)}
          aria-label="Alejar imagen"
          className="rounded-full bg-white/10 p-3 text-white transition-colors hover:bg-white/20"
        >
          <FiZoomOut size={22} />
        </button>

        <button
          type="button"
          onClick={resetZoom}
          aria-label="Restablecer zoom"
          className="rounded-full bg-white/10 p-3 text-white transition-colors hover:bg-white/20"
        >
          <FiRotateCcw size={22} />
        </button>

        <button
          type="button"
          onClick={() => zoomFromCenter(activeZoom.scale + ZOOM_STEP)}
          aria-label="Acercar imagen"
          className="rounded-full bg-white/10 p-3 text-white transition-colors hover:bg-white/20"
        >
          <FiZoomIn size={22} />
        </button>
      </div>

      <button
        type="button"
        onClick={(event) => {
          event.stopPropagation();
          onClose();
        }}
        aria-label="Cerrar imagen ampliada"
        className="absolute right-4 top-4 z-20 rounded-full bg-white/10 p-3 text-white transition-colors hover:bg-white/20"
      >
        <FiX size={22} />
      </button>

      {hasMultipleImages && (
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            onPrevious();
          }}
          aria-label="Imagen anterior"
          className="absolute left-3 z-20 rounded-full bg-white/10 p-3 text-white transition-colors hover:bg-white/20 md:left-8"
        >
          <FiChevronLeft size={26} />
        </button>
      )}

      <div
        ref={stageRef}
        className="flex h-full w-full touch-none items-center justify-center"
      >
        <figure
          className={`flex max-h-[100svh] max-w-[100vw] touch-none select-none flex-col items-center ${
            scale > MIN_ZOOM ? "cursor-grab active:cursor-grabbing" : "cursor-zoom-in"
          }`}
          onClick={(event) => event.stopPropagation()}
          onDoubleClick={handleDoubleClick}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerEnd}
          onPointerCancel={handlePointerEnd}
        >
          <img
            ref={imageRef}
            src={image.src}
            alt={image.alt}
            draggable={false}
            className={`max-w-[100vw] object-contain ${
              hasCaption
                ? "max-h-[calc(100svh-4rem)]"
                : "max-h-[100svh]"
            }`}
            style={{
              transform: `translate3d(${activeZoom.x}px, ${activeZoom.y}px, 0) scale(${activeZoom.scale})`,
              transformOrigin: "center center",
            }}
          />

          {(image.title || image.description) && (
            <figcaption className="mt-4 max-w-2xl text-center text-sm text-white/80">
              {image.title && (
                <span className="block font-medium text-white">
                  {image.title}
                </span>
              )}
              {image.description && (
                <span className="mt-1 block text-white/70">
                  {image.description}
                </span>
              )}
            </figcaption>
          )}
        </figure>
      </div>

      {hasMultipleImages && (
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            onNext();
          }}
          aria-label="Imagen siguiente"
          className="absolute right-3 z-20 rounded-full bg-white/10 p-3 text-white transition-colors hover:bg-white/20 md:right-8"
        >
          <FiChevronRight size={26} />
        </button>
      )}

      <span className="absolute bottom-5 text-sm text-white/70">
        {index + 1} / {total}
      </span>
    </div>,
    document.body,
  );
}
