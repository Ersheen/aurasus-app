"use client";

import { useState, useRef } from "react";
import { createClient } from "@/src/lib/supabase/client";

interface AvatarUploadProps {
  currentAvatarUrl: string | null;
  codename: string;
  onUpload: (url: string) => void;
}

export default function AvatarUpload({ currentAvatarUrl, codename, onUpload }: AvatarUploadProps) {
  const [previewUrl, setPreviewUrl] = useState<string | null>(currentAvatarUrl);
  const [file, setFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadErrorMsg, setUploadErrorMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const fallbackText = codename.slice(0, 2).toUpperCase();

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (selectedFile) {
      if (selectedFile.size > 2 * 1024 * 1024) {
        setUploadErrorMsg("File too large (max 2MB)");
        return;
      }
      setFile(selectedFile);
      const url = URL.createObjectURL(selectedFile);
      setPreviewUrl(url);
      setUploadErrorMsg(null);
    }
  };

  const handleUpload = async () => {
    if (!file) return;
    
    setIsUploading(true);
    setUploadErrorMsg(null);
    try {
      const supabase = createClient();
      
      // Get current user
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (authError || !user) {
        throw new Error("Not authenticated. Please refresh and try again.");
      }
      
      // Upload directly from the browser
      const ext = file.name.split(".").pop() || "png";
      const fileName = `${user.id}/avatar.${ext}`;
      
      const { error: uploadError } = await supabase.storage
        .from("avatars")
        .upload(fileName, file, { contentType: file.type, upsert: true });

      if (uploadError) {
        throw new Error("Upload failed: " + uploadError.message);
      }

      const { data: urlData } = supabase.storage.from("avatars").getPublicUrl(fileName);
      
      if (!urlData?.publicUrl) {
        throw new Error("Could not get public URL for uploaded file.");
      }

      onUpload(urlData.publicUrl);
    } catch (error: any) {
      console.error("Upload failed", error);
      setUploadErrorMsg(error.message || "Failed to upload avatar");
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div className="flex flex-col items-center gap-4">
      <div 
        className="relative w-24 h-24 rounded-full cursor-pointer overflow-hidden border-2 border-brand-cyan group"
        onClick={() => fileInputRef.current?.click()}
      >
        {previewUrl ? (
          <img src={previewUrl} alt="Avatar Preview" className="w-full h-full object-cover" />
        ) : (
          <div className="w-full h-full bg-surface-container flex items-center justify-center text-on-surface text-2xl font-bold bg-gradient-to-br from-brand-cyan to-brand-purple text-[#131313]">
            {fallbackText}
          </div>
        )}
        <div className="absolute inset-0 bg-black/50 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
          <span className="material-symbols-outlined text-white">upload</span>
        </div>
      </div>
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileChange}
        accept="image/*"
        className="hidden"
      />
      {uploadErrorMsg && (
        <div className="text-error text-xs font-label-mono bg-error/10 p-2 rounded w-full text-center">
          {uploadErrorMsg}
        </div>
      )}
      {file && (
        <button
          onClick={handleUpload}
          disabled={isUploading}
          className="btn-secondary py-2 px-4 rounded-full text-sm font-label-mono uppercase tracking-wider disabled:opacity-50"
        >
          {isUploading ? "Uploading..." : "Confirm Upload"}
        </button>
      )}
    </div>
  );
}
