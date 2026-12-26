import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, ExternalLink } from 'lucide-react';

const ImageGalleryViewer = ({ images = [] }) => {
  const sorted = [...images].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  const [activeIndex, setActiveIndex] = useState(0);

  if (sorted.length === 0) {
    return (
      <div className="flex-1 flex items-center justify-center text-sm text-slate-500 p-6">
        No images available.
      </div>
    );
  }

  const current = sorted[activeIndex] || sorted[0];

  return (
    <div className="flex-1 flex flex-col min-h-0">
      {/* Main Image */}
      <div className="relative flex-1 min-h-0 bg-(--bg-subtle) flex items-center justify-center p-3 overflow-hidden">
        <img
          src={current.url}
          alt={current.originalName || `Note photo ${activeIndex + 1}`}
          className="max-w-full max-h-full object-contain rounded-lg shadow-sm"
        />

        {sorted.length > 1 && (
          <>
            <button
              type="button"
              onClick={() => setActiveIndex((prev) => (prev - 1 + sorted.length) % sorted.length)}
              aria-label="Previous photo"
              className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/90 hover:bg-white text-slate-700 shadow-md flex items-center justify-center transition-colors"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => setActiveIndex((prev) => (prev + 1) % sorted.length)}
              aria-label="Next photo"
              className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/90 hover:bg-white text-slate-700 shadow-md flex items-center justify-center transition-colors"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </>
        )}

        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-2 px-3 py-1 rounded-full bg-slate-900/75 text-white text-xs font-medium">
          <span>
            Photo {activeIndex + 1} of {sorted.length}
          </span>
          <a
            href={current.url}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center hover:text-(--accent-text)"
            title="Open full image"
          >
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>

      {/* Thumbnail Strip */}
      {sorted.length > 1 && (
        <div className="flex items-center gap-2 p-2.5 bg-(--bg-surface) border-t border-(--border-hairline) overflow-x-auto">
          {sorted.map((img, idx) => (
            <button
              key={img.publicId || idx}
              type="button"
              onClick={() => setActiveIndex(idx)}
              className={`relative shrink-0 w-14 h-14 rounded-lg overflow-hidden border-2 transition-all ${
                idx === activeIndex
                  ? 'border-(--accent) ring-2 ring-(--accent)/20'
                  : 'border-slate-200 opacity-70 hover:opacity-100'
              }`}
              aria-label={`View photo ${idx + 1}`}
            >
              <img src={img.url} alt={`Thumb ${idx + 1}`} className="w-full h-full object-cover" />
              <span className="absolute bottom-0 inset-x-0 bg-slate-900/70 text-white text-[9px] font-bold text-center">
                {idx + 1}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

export default ImageGalleryViewer;
