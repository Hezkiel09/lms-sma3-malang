import React, { useEffect, useRef, useState, useCallback } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import { PDFDocument } from 'pdf-lib';
import {
  Pen,
  Highlighter,
  Type,
  Undo2,
  Trash2,
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  X,
  Check,
  Loader2,
} from 'lucide-react';

pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url
).toString();

const PEN_COLORS = [
  { label: 'Merah', value: '#EF4444' },
  { label: 'Biru', value: '#2563EB' },
  { label: 'Hijau', value: '#16A34A' },
  { label: 'Hitam', value: '#1E293B' },
];

const PEN_WIDTHS = [
  { label: 'Tipis', value: 2 },
  { label: 'Sedang', value: 4 },
  { label: 'Tebal', value: 7 },
];

const HIGHLIGHT_COLORS = [
  { label: 'Kuning', value: '#FACC15' },
  { label: 'Hijau Stabilo', value: '#4ADE80' },
];

const renderAnnotationsToCanvas = (ctx, width, height, annotations, scaleFactor = 1) => {
  ctx.clearRect(0, 0, width, height);

  for (const item of annotations) {
    if (item.type === 'draw' || item.type === 'highlight') {
      if (!item.points || item.points.length === 0) continue;

      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = item.color;
      ctx.lineWidth = (item.width || 4) * scaleFactor;
      ctx.globalAlpha = item.type === 'highlight' ? 0.35 : 1;

      ctx.beginPath();
      const first = item.points[0];
      ctx.moveTo(first.x * width, first.y * height);

      if (item.points.length === 1) {
        ctx.lineTo(first.x * width + 0.1, first.y * height + 0.1);
      } else {
        for (let i = 1; i < item.points.length; i++) {
          ctx.lineTo(item.points[i].x * width, item.points[i].y * height);
        }
      }
      ctx.stroke();
      ctx.restore();
    } else if (item.type === 'highlight-rect' && Array.isArray(item.rects)) {
      ctx.save();
      ctx.fillStyle = item.color || '#FACC15';
      ctx.globalAlpha = 0.38;
      for (const r of item.rects) {
        ctx.fillRect(r.x * width, r.y * height, r.width * width, r.height * height);
      }
      ctx.restore();
    } else if (item.type === 'text' && item.text) {
      ctx.save();
      const fontSize = Math.round((item.fontSize || 16) * scaleFactor);
      ctx.font = `bold ${fontSize}px sans-serif`;
      ctx.fillStyle = item.color || '#EF4444';
      ctx.textBaseline = 'top';
      const lines = String(item.text).split('\n');
      lines.forEach((line, idx) => {
        ctx.fillText(line, item.x * width, item.y * height + idx * (fontSize * 1.25));
      });
      ctx.restore();
    }
  }
};

const PdfAnnotatorModal = ({ isOpen, pdfBytes, fileName = 'dokumen.pdf', onClose, onSave }) => {
  const [pdfDocProxy, setPdfDocProxy] = useState(null);
  const [numPages, setNumPages] = useState(1);
  const [currentPage, setCurrentPage] = useState(1);
  const [zoom, setZoom] = useState(1.0);
  const [loadingPdf, setLoadingPdf] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [renderError, setRenderError] = useState('');
  const [exportError, setExportError] = useState('');

  // Alat aktif
  const [tool, setTool] = useState('draw'); // 'draw' | 'highlight' | 'text'
  const [penColor, setPenColor] = useState('#EF4444');
  const [penWidth, setPenWidth] = useState(4);
  const [highlightColor, setHighlightColor] = useState('#FACC15');

  // State anotasi per halaman: { [pageNumber]: Array<Annotation> }
  const [annotationsByPage, setAnnotationsByPage] = useState({});
  const [canvasSize, setCanvasSize] = useState({ width: 0, height: 0 });
  const [pageTextBoxes, setPageTextBoxes] = useState([]);

  // State menggambar aktif
  const isDrawingRef = useRef(false);
  const activeStrokeRef = useRef(null);
  const highlightStartRef = useRef(null);

  // State inline input teks
  const [pendingText, setPendingText] = useState(null); // { x, y, value }
  const [draggingTextId, setDraggingTextId] = useState(null);
  const dragOffsetRef = useRef({ dx: 0, dy: 0 });

  const pdfCanvasRef = useRef(null);
  const overlayCanvasRef = useRef(null);
  const renderTaskRef = useRef(null);

  // 1. Load dokumen PDF menggunakan pdfjs-dist
  useEffect(() => {
    if (!isOpen || !pdfBytes) return;

    let cancelled = false;
    let loadedDoc = null;

    const loadPdf = async () => {
      try {
        setLoadingPdf(true);
        setRenderError('');
        // Clone buffer agar tetap utuh dan tidak detached oleh worker pdf.js
        const copyBytes = new Uint8Array(pdfBytes).slice();
        const loadingTask = pdfjsLib.getDocument({ data: copyBytes });
        loadedDoc = await loadingTask.promise;
        if (cancelled) {
          if (typeof loadedDoc?.destroy === 'function') {
            Promise.resolve(loadedDoc.destroy()).catch(() => {});
          }
          return;
        }
        setPdfDocProxy(loadedDoc);
        setNumPages(loadedDoc.numPages || 1);
        setCurrentPage(1);
        setAnnotationsByPage({});
      } catch (err) {
        console.error('[PdfAnnotatorModal] Gagal memuat PDF:', err);
        if (!cancelled) {
          setRenderError('Gagal memuat pratinjau PDF. Pastikan berkas PDF valid.');
        }
      } finally {
        if (!cancelled) setLoadingPdf(false);
      }
    };

    loadPdf();

    return () => {
      cancelled = true;
      if (typeof loadedDoc?.destroy === 'function') {
        Promise.resolve(loadedDoc.destroy()).catch(() => {});
      } else if (typeof loadedDoc?.cleanup === 'function') {
        Promise.resolve(loadedDoc.cleanup()).catch(() => {});
      }
    };
  }, [isOpen, pdfBytes]);

  // 2. Render halaman PDF aktif ke canvas dasar
  useEffect(() => {
    if (!isOpen || !pdfDocProxy) return;

    let cancelled = false;

    const renderPage = async () => {
      try {
        if (renderTaskRef.current) {
          renderTaskRef.current.cancel();
        }
        const page = await pdfDocProxy.getPage(currentPage);
        if (cancelled) return;

        const baseScale = 1.25 * zoom;
        const viewport = page.getViewport({ scale: baseScale });
        const pdfCanvas = pdfCanvasRef.current;
        const overlayCanvas = overlayCanvasRef.current;
        if (!pdfCanvas || !overlayCanvas) return;

        pdfCanvas.width = Math.floor(viewport.width);
        pdfCanvas.height = Math.floor(viewport.height);
        overlayCanvas.width = Math.floor(viewport.width);
        overlayCanvas.height = Math.floor(viewport.height);

        setCanvasSize({
          width: Math.floor(viewport.width),
          height: Math.floor(viewport.height),
        });

        const ctx = pdfCanvas.getContext('2d');
        const task = page.render({ canvasContext: ctx, viewport });
        renderTaskRef.current = task;
        await task.promise;

        // Ekstrak koordinat bounding box teks PDF untuk text-snapping stabilo
        try {
          const textContent = await page.getTextContent();
          if (cancelled) return;
          const boxes = [];
          for (const item of textContent.items || []) {
            if (!item.str || !item.str.trim()) continue;
            const tx = pdfjsLib.Util.transform(viewport.transform, item.transform);
            const fontHeight =
              Math.hypot(tx[2], tx[3]) ||
              Math.abs(tx[0]) ||
              (item.height ? item.height * viewport.scale : 12);
            const boxWidth = (item.width || 0) * viewport.scale;
            if (boxWidth <= 0 || fontHeight <= 0) continue;

            const boxX = tx[4];
            const boxY = tx[5] - fontHeight * 0.95;
            const boxH = fontHeight * 1.15;

            boxes.push({
              x: boxX / viewport.width,
              y: boxY / viewport.height,
              width: boxWidth / viewport.width,
              height: boxH / viewport.height,
            });
          }
          setPageTextBoxes(boxes);
        } catch (textErr) {
          console.warn('[PdfAnnotatorModal] Gagal membaca textContent PDF:', textErr);
          if (!cancelled) setPageTextBoxes([]);
        }
      } catch (err) {
        if (err?.name !== 'RenderingCancelledException') {
          console.error('[PdfAnnotatorModal] Gagal merender halaman:', err);
        }
      }
    };

    renderPage();

    return () => {
      cancelled = true;
    };
  }, [isOpen, pdfDocProxy, currentPage, zoom]);

  // 3. Sinkronkan ulang layer anotasi setiap kali annotationsByPage / canvasSize berubah
  const redrawOverlay = useCallback(
    (extraStroke = null) => {
      const overlay = overlayCanvasRef.current;
      if (!overlay) return;
      const ctx = overlay.getContext('2d');
      // Hanya gambar stroke & highlight di canvas (teks dirender sebagai elemen interaktif di atasnya)
      const pageItems = (annotationsByPage[currentPage] || []).filter(
        (item) => item.type !== 'text'
      );
      const list = extraStroke ? [...pageItems, extraStroke] : pageItems;
      renderAnnotationsToCanvas(ctx, overlay.width, overlay.height, list, zoom);
    },
    [annotationsByPage, currentPage, zoom]
  );

  useEffect(() => {
    redrawOverlay();
  }, [redrawOverlay, canvasSize]);

  // 4. Undo & Ctrl+Z
  const handleUndo = useCallback(() => {
    setAnnotationsByPage((prev) => {
      const currentList = prev[currentPage] || [];
      if (currentList.length === 0) return prev;
      return {
        ...prev,
        [currentPage]: currentList.slice(0, -1),
      };
    });
  }, [currentPage]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        if (pendingText) return;
        e.preventDefault();
        handleUndo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, handleUndo, pendingText]);

  const handleClearPage = () => {
    setPendingText(null);
    setAnnotationsByPage((prev) => ({
      ...prev,
      [currentPage]: [],
    }));
  };

  // Helper koordinat ternormalisasi (0..1)
  const getNormalizedPoint = (e) => {
    const canvas = overlayCanvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const x = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    const y = Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height));
    return { x, y };
  };

  // Helper menghitung kotak stabilo menempel ke teks (atau garis lurus horizontal jika scan)
  const computeHighlightRects = (startPt, currentPt) => {
    if (!pageTextBoxes || pageTextBoxes.length === 0) {
      // Fallback PDF hasil scan: kunci gerakan horizontal pada koordinat Y awal
      const minX = Math.min(startPt.x, currentPt.x);
      const maxX = Math.max(startPt.x, currentPt.x);
      const barHeight = 0.024;
      return [
        {
          x: minX,
          y: Math.max(0, startPt.y - barHeight / 2),
          width: Math.max(0.005, maxX - minX),
          height: barHeight,
        },
      ];
    }

    const selMinX = Math.min(startPt.x, currentPt.x);
    const selMaxX = Math.max(startPt.x, currentPt.x);
    const selMinY = Math.min(startPt.y, currentPt.y);
    const selMaxY = Math.max(startPt.y, currentPt.y);

    const matched = pageTextBoxes.filter((b) => {
      const bMaxX = b.x + b.width;
      const bMaxY = b.y + b.height;
      return b.x <= selMaxX && bMaxX >= selMinX && b.y <= selMaxY && bMaxY >= selMinY;
    });

    if (matched.length === 0) return [];

    // Gabungkan kotak yang berada di baris yang sama agar rapi tanpa celah
    const sorted = [...matched].sort((a, b) => a.y - b.y || a.x - b.x);
    const merged = [];

    for (const box of sorted) {
      const last = merged[merged.length - 1];
      if (
        last &&
        Math.abs(last.y - box.y) < Math.max(last.height, box.height) * 0.5 &&
        box.x <= last.x + last.width + 0.018
      ) {
        const newMinX = Math.min(last.x, box.x);
        const newMaxX = Math.max(last.x + last.width, box.x + box.width);
        const newMinY = Math.min(last.y, box.y);
        const newMaxY = Math.max(last.y + last.height, box.y + box.height);
        last.x = newMinX;
        last.y = newMinY;
        last.width = newMaxX - newMinX;
        last.height = newMaxY - newMinY;
      } else {
        merged.push({ ...box });
      }
    }

    return merged;
  };

  const handlePointerDown = (e) => {
    if (loadingPdf || exporting) return;
    const pt = getNormalizedPoint(e);

    if (tool === 'text') {
      setPendingText({ x: pt.x, y: pt.y, value: '' });
      return;
    }

    isDrawingRef.current = true;

    if (tool === 'highlight') {
      highlightStartRef.current = pt;
      const rects = computeHighlightRects(pt, pt);
      activeStrokeRef.current = {
        type: 'highlight-rect',
        color: highlightColor,
        rects,
      };
      redrawOverlay(activeStrokeRef.current);
      return;
    }

    activeStrokeRef.current = {
      type: 'draw',
      color: penColor,
      width: penWidth,
      points: [pt],
    };
    redrawOverlay(activeStrokeRef.current);
  };

  const handlePointerMove = (e) => {
    if (draggingTextId) {
      const pt = getNormalizedPoint(e);
      setAnnotationsByPage((prev) => ({
        ...prev,
        [currentPage]: (prev[currentPage] || []).map((item) =>
          item.id === draggingTextId
            ? {
                ...item,
                x: Math.min(0.95, Math.max(0, pt.x - dragOffsetRef.current.dx)),
                y: Math.min(0.95, Math.max(0, pt.y - dragOffsetRef.current.dy)),
              }
            : item
        ),
      }));
      return;
    }

    if (!isDrawingRef.current || !activeStrokeRef.current) return;
    const pt = getNormalizedPoint(e);

    if (activeStrokeRef.current.type === 'highlight-rect' && highlightStartRef.current) {
      activeStrokeRef.current.rects = computeHighlightRects(highlightStartRef.current, pt);
      redrawOverlay(activeStrokeRef.current);
      return;
    }

    activeStrokeRef.current.points.push(pt);
    redrawOverlay(activeStrokeRef.current);
  };

  const handlePointerUp = () => {
    if (draggingTextId) {
      setDraggingTextId(null);
      return;
    }

    if (!isDrawingRef.current || !activeStrokeRef.current) return;
    isDrawingRef.current = false;
    const finishedStroke = activeStrokeRef.current;
    activeStrokeRef.current = null;
    highlightStartRef.current = null;

    if (
      finishedStroke.type === 'highlight-rect' &&
      (!finishedStroke.rects || finishedStroke.rects.length === 0)
    ) {
      redrawOverlay();
      return;
    }

    setAnnotationsByPage((prev) => ({
      ...prev,
      [currentPage]: [...(prev[currentPage] || []), finishedStroke],
    }));
  };

  const handleConfirmPendingText = () => {
    if (!pendingText) return;
    const trimmed = pendingText.value.trim();
    if (trimmed) {
      const newTextItem = {
        id: `txt_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        type: 'text',
        x: pendingText.x,
        y: pendingText.y,
        text: trimmed,
        color: '#EF4444',
        fontSize: 16,
      };
      setAnnotationsByPage((prev) => ({
        ...prev,
        [currentPage]: [...(prev[currentPage] || []), newTextItem],
      }));
    }
    setPendingText(null);
  };

  const handleDeleteTextItem = (id) => {
    setAnnotationsByPage((prev) => ({
      ...prev,
      [currentPage]: (prev[currentPage] || []).filter((item) => item.id !== id),
    }));
  };

  // 5. Export hasil koreksi dengan pdf-lib
  const handleSaveExport = async () => {
    if (!pdfBytes || exporting) return;

    try {
      setExporting(true);
      setExportError('');

      const safeSourceBytes = new Uint8Array(pdfBytes).slice();
      const pdfDoc = await PDFDocument.load(safeSourceBytes);
      const pages = pdfDoc.getPages();

      const scaleExport = 1.5;

      for (const [pageNumStr, pageAnnotations] of Object.entries(annotationsByPage)) {
        if (!pageAnnotations || pageAnnotations.length === 0) continue;
        const pageIndex = Number(pageNumStr) - 1;
        if (pageIndex < 0 || pageIndex >= pages.length) continue;

        const page = pages[pageIndex];
        const pageWidth = page.getWidth();
        const pageHeight = page.getHeight();

        const offscreen = document.createElement('canvas');
        offscreen.width = Math.max(1, Math.floor(pageWidth * scaleExport));
        offscreen.height = Math.max(1, Math.floor(pageHeight * scaleExport));

        const ctx = offscreen.getContext('2d');
        if (!ctx) continue;

        // Skala stroke relatif terhadap halaman PDF
        renderAnnotationsToCanvas(
          ctx,
          offscreen.width,
          offscreen.height,
          pageAnnotations,
          scaleExport * 0.8
        );

        const pngDataUrl = offscreen.toDataURL('image/png');
        const pngImage = await pdfDoc.embedPng(pngDataUrl);

        page.drawImage(pngImage, {
          x: 0,
          y: 0,
          width: pageWidth,
          height: pageHeight,
        });
      }

      const savedPdfBytes = await pdfDoc.save();
      const safeFileName = String(fileName || 'dokumen.pdf');
      const baseName = safeFileName.replace(/^koreksi_/i, '');
      const outputFileName = `koreksi_${baseName.toLowerCase().endsWith('.pdf') ? baseName : `${baseName}.pdf`}`;
      const outputFile = new File([savedPdfBytes], outputFileName, {
        type: 'application/pdf',
      });

      setExporting(false);
      onSave(outputFile);
    } catch (err) {
      console.error('[PdfAnnotatorModal] Gagal mengekspor PDF:', err);
      setExportError(
        err?.message || 'Terjadi kesalahan saat menyimpan hasil koreksi PDF. Silakan coba lagi.'
      );
      setExporting(false);
    }
  };

  if (!isOpen) return null;

  const currentTextItems = (annotationsByPage[currentPage] || []).filter(
    (item) => item.type === 'text'
  );

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/90 flex flex-col select-none">
      {/* TOP TOOLBAR */}
      <header className="bg-slate-800 border-b border-slate-700 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-white shrink-0">
        {/* KIRI: ALAT KOREKSI */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setTool('draw');
              setPendingText(null);
            }}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition ${
              tool === 'draw'
                ? 'bg-[#0088A8] text-white'
                : 'bg-slate-700 text-slate-200 hover:bg-slate-600'
            }`}
          >
            <Pen size={14} /> Pena
          </button>

          <button
            type="button"
            onClick={() => {
              setTool('highlight');
              setPendingText(null);
            }}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition ${
              tool === 'highlight'
                ? 'bg-[#0088A8] text-white'
                : 'bg-slate-700 text-slate-200 hover:bg-slate-600'
            }`}
          >
            <Highlighter size={14} /> Stabilo
          </button>

          <button
            type="button"
            onClick={() => setTool('text')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition ${
              tool === 'text'
                ? 'bg-[#0088A8] text-white'
                : 'bg-slate-700 text-slate-200 hover:bg-slate-600'
            }`}
          >
            <Type size={14} /> Tambah Teks
          </button>

          {/* Opsi Warna & Ketebalan Pena */}
          {tool === 'draw' && (
            <div className="flex items-center gap-2 pl-2 border-l border-slate-600">
              <div className="flex items-center gap-1">
                {PEN_COLORS.map((c) => (
                  <button
                    key={c.value}
                    type="button"
                    title={c.label}
                    onClick={() => setPenColor(c.value)}
                    className={`w-5 h-5 rounded-full cursor-pointer border-2 transition ${
                      penColor === c.value ? 'border-white scale-110' : 'border-transparent'
                    }`}
                    style={{ backgroundColor: c.value }}
                  />
                ))}
              </div>
              <div className="flex items-center gap-1 pl-1">
                {PEN_WIDTHS.map((w) => (
                  <button
                    key={w.value}
                    type="button"
                    onClick={() => setPenWidth(w.value)}
                    className={`px-2 py-1 rounded-lg text-[10px] font-semibold cursor-pointer transition ${
                      penWidth === w.value
                        ? 'bg-slate-200 text-slate-900'
                        : 'bg-slate-700 text-slate-300 hover:bg-slate-600'
                    }`}
                  >
                    {w.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Opsi Warna Stabilo */}
          {tool === 'highlight' && (
            <div className="flex items-center gap-1.5 pl-2 border-l border-slate-600">
              {HIGHLIGHT_COLORS.map((c) => (
                <button
                  key={c.value}
                  type="button"
                  title={c.label}
                  onClick={() => setHighlightColor(c.value)}
                  className={`w-5 h-5 rounded-full cursor-pointer border-2 transition ${
                    highlightColor === c.value ? 'border-white scale-110' : 'border-transparent'
                  }`}
                  style={{ backgroundColor: c.value }}
                />
              ))}
            </div>
          )}
        </div>

        {/* TENGAH: UNDO, CLEAR, NAVIGASI HALAMAN, ZOOM */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleUndo}
            title="Undo (Ctrl+Z)"
            className="px-2.5 py-1.5 rounded-xl bg-slate-700 hover:bg-slate-600 text-xs font-semibold flex items-center gap-1 cursor-pointer"
          >
            <Undo2 size={14} /> Undo
          </button>

          <button
            type="button"
            onClick={handleClearPage}
            className="px-2.5 py-1.5 rounded-xl bg-slate-700 hover:bg-rose-600 text-xs font-semibold flex items-center gap-1 cursor-pointer transition"
          >
            <Trash2 size={14} /> Hapus Halaman Ini
          </button>

          <div className="flex items-center gap-1 pl-2 border-l border-slate-600">
            <button
              type="button"
              disabled={currentPage <= 1}
              onClick={() => {
                setPendingText(null);
                setCurrentPage((p) => Math.max(1, p - 1));
              }}
              className="p-1.5 rounded-lg bg-slate-700 hover:bg-slate-600 disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft size={15} />
            </button>
            <span className="text-xs font-medium px-2 whitespace-nowrap">
              Halaman {currentPage} dari {numPages}
            </span>
            <button
              type="button"
              disabled={currentPage >= numPages}
              onClick={() => {
                setPendingText(null);
                setCurrentPage((p) => Math.min(numPages, p + 1));
              }}
              className="p-1.5 rounded-lg bg-slate-700 hover:bg-slate-600 disabled:opacity-40 cursor-pointer"
            >
              <ChevronRight size={15} />
            </button>
          </div>

          <div className="flex items-center gap-1 pl-2 border-l border-slate-600">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.25).toFixed(2))))}
              className="p-1.5 rounded-lg bg-slate-700 hover:bg-slate-600 cursor-pointer"
              title="Zoom Out"
            >
              <ZoomOut size={15} />
            </button>
            <span className="text-xs font-semibold w-12 text-center">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(2.0, Number((z + 0.25).toFixed(2))))}
              className="p-1.5 rounded-lg bg-slate-700 hover:bg-slate-600 cursor-pointer"
              title="Zoom In"
            >
              <ZoomIn size={15} />
            </button>
          </div>
        </div>

        {/* KANAN: BATAL & SELESAI */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={exporting}
            className="px-4 py-1.5 rounded-xl bg-slate-700 hover:bg-slate-600 text-xs font-bold cursor-pointer transition"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={handleSaveExport}
            disabled={loadingPdf || exporting || Boolean(renderError)}
            className="px-4 py-1.5 rounded-xl bg-[#054C5A] hover:bg-[#033742] disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer transition shadow-sm"
          >
            {exporting ? (
              <>
                <Loader2 size={14} className="animate-spin" /> Memproses...
              </>
            ) : (
              <>
                <Check size={14} /> Selesai &amp; Gunakan File
              </>
            )}
          </button>
        </div>
      </header>

      {/* BANNER ERROR EXPORT */}
      {exportError && (
        <div className="bg-rose-600 text-white px-4 py-2 text-xs font-semibold flex items-center justify-between">
          <span>{exportError}</span>
          <button
            type="button"
            onClick={() => setExportError('')}
            className="p-1 hover:bg-rose-700 rounded cursor-pointer"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* AREA KANVAS TENGAH */}
      <div className="flex-1 overflow-auto p-6 flex justify-center items-start">
        {loadingPdf ? (
          <div className="flex flex-col items-center justify-center py-20 text-white gap-3">
            <Loader2 size={32} className="animate-spin text-cyan-400" />
            <p className="text-xs font-medium text-slate-300">Memuat halaman PDF...</p>
          </div>
        ) : renderError ? (
          <div className="bg-rose-500/20 border border-rose-400 text-rose-100 px-6 py-4 rounded-2xl text-xs">
            {renderError}
          </div>
        ) : (
          <div
            className="relative bg-white shadow-2xl rounded-sm overflow-hidden"
            style={{
              width: canvasSize.width || 'auto',
              height: canvasSize.height || 'auto',
            }}
          >
            {/* Layer 1: Halaman PDF */}
            <canvas ref={pdfCanvasRef} className="block" />

            {/* Layer 2: Kanvas Coretan & Stabilo */}
            <canvas
              ref={overlayCanvasRef}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerLeave={handlePointerUp}
              className={`absolute inset-0 touch-none ${
                tool === 'text' ? 'cursor-text' : 'cursor-crosshair'
              }`}
            />

            {/* Layer 3: Objek Teks Interaktif */}
            {currentTextItems.map((item) => (
              <div
                key={item.id}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  const pt = getNormalizedPoint(e);
                  dragOffsetRef.current = { dx: pt.x - item.x, dy: pt.y - item.y };
                  setDraggingTextId(item.id);
                }}
                style={{
                  left: `${item.x * 100}%`,
                  top: `${item.y * 100}%`,
                  color: item.color,
                  fontSize: `${Math.round((item.fontSize || 16) * zoom)}px`,
                }}
                className="group absolute z-10 font-bold leading-tight whitespace-pre-wrap cursor-move px-1.5 py-0.5 rounded border border-transparent hover:border-red-400 hover:bg-white/70"
              >
                {item.text}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDeleteTextItem(item.id);
                  }}
                  title="Hapus teks"
                  className="hidden group-hover:flex absolute -top-2.5 -right-2.5 w-5 h-5 rounded-full bg-rose-600 text-white items-center justify-center shadow cursor-pointer"
                >
                  <X size={11} />
                </button>
              </div>
            ))}

            {/* Inline Input untuk Tambah Teks */}
            {pendingText && (
              <div
                style={{
                  left: `${pendingText.x * 100}%`,
                  top: `${pendingText.y * 100}%`,
                }}
                className="absolute z-20 bg-white border-2 border-[#0088A8] rounded-xl shadow-lg p-2 flex items-center gap-1.5 min-w-[200px]"
                onPointerDown={(e) => e.stopPropagation()}
              >
                <input
                  type="text"
                  autoFocus
                  value={pendingText.value}
                  onChange={(e) =>
                    setPendingText((prev) => ({ ...prev, value: e.target.value }))
                  }
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleConfirmPendingText();
                    } else if (e.key === 'Escape') {
                      setPendingText(null);
                    }
                  }}
                  placeholder="Ketik catatan..."
                  className="text-xs font-bold text-red-600 focus:outline-none flex-1 min-w-0"
                />
                <button
                  type="button"
                  onClick={handleConfirmPendingText}
                  className="p-1 rounded-lg bg-[#054C5A] text-white hover:bg-[#033742] cursor-pointer"
                  title="Simpan teks"
                >
                  <Check size={13} />
                </button>
                <button
                  type="button"
                  onClick={() => setPendingText(null)}
                  className="p-1 rounded-lg bg-slate-100 text-slate-600 hover:bg-slate-200 cursor-pointer"
                  title="Batal"
                >
                  <X size={13} />
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default PdfAnnotatorModal;
