import { useState, useRef, useEffect } from 'react';
import { motion } from 'framer-motion';
import { UploadCloud, Image as ImageIcon, X, Camera } from 'lucide-react';
import { CIVIC_EASE, TIMINGS } from '../utils/motion';

const UploadBox = ({ onUpload, initialPreview = null }) => {
  const [dragActive, setDragActive] = useState(false);
  const [preview, setPreview] = useState(initialPreview);
  const [fileName, setFileName] = useState('');
  const inputRef = useRef(null);
  const cameraInputRef = useRef(null);

  useEffect(() => {
    setPreview(initialPreview);
  }, [initialPreview]);

  const handleDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const processFile = (file) => {
    if (!file || !file.type.startsWith('image/')) return;
    const url = URL.createObjectURL(file);
    setPreview(url);
    setFileName(file.name);
    onUpload(file, url);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      processFile(e.dataTransfer.files[0]);
    }
  };

  const handleChange = (e) => {
    e.preventDefault();
    if (e.target.files && e.target.files[0]) {
      processFile(e.target.files[0]);
    }
  };

  const removeImage = (e) => {
    e.stopPropagation();
    setPreview(null);
    setFileName('');
    if (inputRef.current) inputRef.current.value = '';
    if (cameraInputRef.current) cameraInputRef.current.value = '';
    onUpload(null, null);
  };

  const handleCameraCapture = (e) => {
    e.stopPropagation();
    if (cameraInputRef.current) {
      cameraInputRef.current.click();
    }
  };

  return (
    <div className="w-full max-w-2xl mx-auto">
      <div
        className={`relative bg-white rounded-2xl p-6 sm:p-10 border-2 transition-all duration-200 min-h-[300px] sm:min-h-[340px] flex flex-col items-center justify-center text-center overflow-hidden ${
          dragActive
            ? 'border-emerald-600 bg-emerald-50/70 shadow-md'
            : 'border-dashed border-gray-300 hover:border-emerald-500 hover:bg-gray-50/60 shadow-xs'
        } ${!preview ? 'cursor-pointer' : ''}`}
        style={{ transitionTimingFunction: 'cubic-bezier(0.2, 0, 0, 1)' }}
        onDragEnter={handleDrag}
        onDragLeave={handleDrag}
        onDragOver={handleDrag}
        onDrop={handleDrop}
        onClick={() => !preview && inputRef.current?.click()}
      >
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          onChange={handleChange}
          className="hidden"
        />
        <input
          ref={cameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          onChange={handleChange}
          className="hidden"
        />

        <div className="relative z-10 w-full flex flex-col items-center justify-center">
          {preview ? (
            <motion.div
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: TIMINGS.entrance, ease: CIVIC_EASE }}
              className="relative w-full aspect-[16/10] max-h-[320px] rounded-xl overflow-hidden group border border-gray-200 shadow-xs bg-gray-100"
            >
              <img
                src={preview}
                alt="Selected issue evidence preview"
                className="w-full h-full object-cover"
              />
              {fileName && (
                <div className="absolute bottom-2.5 left-2.5 px-2.5 py-1 rounded-md bg-black/65 backdrop-blur-xs text-white text-[11px] font-mono max-w-[70%] truncate">
                  {fileName}
                </div>
              )}
              <button
                type="button"
                onClick={removeImage}
                className="civic-btn absolute top-2.5 right-2.5 bg-white/95 text-red-600 p-2 rounded-full hover:bg-red-50 border border-gray-200 shadow-sm cursor-pointer"
                aria-label="Remove uploaded image"
              >
                <X className="w-4 h-4" />
              </button>
            </motion.div>
          ) : (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: TIMINGS.entrance, ease: CIVIC_EASE }}
              className="flex flex-col items-center justify-center space-y-4"
            >
              <div className="w-16 h-16 bg-emerald-50 rounded-2xl flex items-center justify-center border border-emerald-100">
                <UploadCloud className="w-8 h-8 text-emerald-700" />
              </div>
              <div>
                <p className="text-lg sm:text-xl font-heading font-bold text-gray-900 mb-1">
                  Upload issue evidence
                </p>
                <p className="text-xs sm:text-sm text-gray-500 font-medium">
                  Drag and drop an image here, or click to browse
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                <div className="flex items-center gap-1.5 text-xs font-medium text-gray-600 bg-gray-100 px-3 py-1.5 rounded-full">
                  <ImageIcon className="w-3.5 h-3.5" />
                  <span>JPG, PNG up to 10MB</span>
                </div>

                <button
                  type="button"
                  onClick={handleCameraCapture}
                  className="civic-btn flex items-center gap-1.5 px-4 py-1.5 bg-emerald-50 text-emerald-800 rounded-full border border-emerald-200 hover:bg-emerald-100 font-semibold text-xs sm:text-sm cursor-pointer"
                >
                  <Camera className="w-3.5 h-3.5" />
                  <span>Take Photo</span>
                </button>
              </div>
            </motion.div>
          )}
        </div>
      </div>
    </div>
  );
};

export default UploadBox;
