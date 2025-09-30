
import React, { useState, useCallback } from 'react';
import { UploadIcon, FileIcon } from './Icons';

interface FileUploadProps {
    onFilesSelected: (files: File[]) => void;
}

const FileUpload: React.FC<FileUploadProps> = ({ onFilesSelected }) => {
    const [dragActive, setDragActive] = useState(false);
    const [selectedFiles, setSelectedFiles] = useState<File[]>([]);

    const handleDrag = (e: React.DragEvent<HTMLDivElement | HTMLFormElement>) => {
        e.preventDefault();
        e.stopPropagation();
        if (e.type === "dragenter" || e.type === "dragover") {
            setDragActive(true);
        } else if (e.type === "dragleave") {
            setDragActive(false);
        }
    };

    const handleDrop = useCallback((e: React.DragEvent<HTMLDivElement>) => {
        e.preventDefault();
        e.stopPropagation();
        setDragActive(false);
        if (e.dataTransfer.files && e.dataTransfer.files[0]) {
            const files = Array.from(e.dataTransfer.files);
            setSelectedFiles(files);
            onFilesSelected(files);
        }
    }, [onFilesSelected]);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        e.preventDefault();
        if (e.target.files && e.target.files[0]) {
            const files = Array.from(e.target.files);
            setSelectedFiles(files);
            onFilesSelected(files);
        }
    };

    return (
        <div className="glass-panel p-6">
             <h2 className="text-lg font-bold mb-4">2. Cargar Archivos</h2>
            <form id="form-file-upload" onDragEnter={handleDrag} onSubmit={(e) => e.preventDefault()}>
                <label
                    htmlFor="input-file-upload"
                    className={`relative block w-full h-48 rounded-lg border-2 border-dashed file-dropzone ${dragActive ? 'file-dropzone-active' : ''} transition-colors cursor-pointer`}
                >
                    <div className="flex flex-col items-center justify-center h-full">
                        <UploadIcon />
                        <p className="mt-2 text-sm" style={{color: 'var(--color-text-secondary)'}}>
                            <span className="font-semibold text-accent">Haz clic para subir</span> o arrastra y suelta
                        </p>
                        <p className="text-xs" style={{color: 'var(--color-text-muted)'}}>Archivos .XLS</p>
                    </div>
                    <input id="input-file-upload" type="file" multiple={true} accept=".xls" className="hidden" onChange={handleChange} />
                </label>
                {dragActive && <div className="absolute inset-0 w-full h-full" onDragEnter={handleDrag} onDragLeave={handleDrag} onDragOver={handleDrag} onDrop={handleDrop}></div>}
            </form>
            {selectedFiles.length > 0 && (
                <div className="mt-4">
                    <h3 className="font-semibold text-sm mb-2" style={{color: 'var(--color-text-primary)'}}>Archivos seleccionados:</h3>
                    <ul className="space-y-1 max-h-24 overflow-y-auto scrollbar-thin pr-2">
                        {selectedFiles.map((file, i) => (
                            <li key={i} className="flex items-center text-xs p-2 rounded-md" style={{backgroundColor: 'var(--color-input-bg)'}}>
                                <FileIcon />
                                <span className="ml-2 truncate">{file.name}</span>
                            </li>
                        ))}
                    </ul>
                </div>
            )}
        </div>
    );
};

export default FileUpload;