"use client";

import { useState } from "react";
import { uploadAvatarAction } from "@/src/app/actions";

interface AvatarUploadSectionProps {
  avatarUrl: string | null;
  onUpload?: (url: string) => void;
}

export default function AvatarUploadSection({ avatarUrl, onUpload }: AvatarUploadSectionProps) {
  const [preview, setPreview] = useState<string | null>(null);

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      alert("Please select an image file");
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      alert("File too large (max 2MB)");
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    setPreview(objectUrl);

    const formData = new FormData();
    formData.append("avatar", file);
    try {
      const url = await uploadAvatarAction(formData);
      // Update local preview with the actual uploaded URL
      setPreview(url);
      if (onUpload) {
        onUpload(url);
      }
      URL.revokeObjectURL(objectUrl);
    } catch (err: any) {
      setPreview(null);
      alert(err.message || "Upload failed");
      URL.revokeObjectURL(objectUrl);
    }
  };

  return (
    <div className="mb-md flex items-center gap-md p-md glass-card border-brand-cyan/20">
      <div className="relative">
        {preview ? (
          <img src={preview} alt="Preview" className="h-16 w-16 rounded-full object-cover" />
        ) : avatarUrl ? (
          <img src={avatarUrl} alt="Avatar" className="h-16 w-16 rounded-full object-cover" />
        ) : (
          <div className="h-16 w-16 rounded-full bg-gradient-to-br from-primary to-secondary flex items-center justify-center text-2xl font-headline-xl text-[#131313] font-bold">
            Anon
          </div>
        )}
        <label className="absolute bottom-0 right-0 cursor-pointer">
          <span className="material-symbols-outlined text-primary bg-background px-2 rounded-full text-sm">camera_alt</span>
          <input type="file" accept="image/*" onChange={handleFileSelect} className="sr-only" />
        </label>
      </div>
      <div className="flex-1">
        <p className="font-label-mono text-label-mono text-primary uppercase mb-1">Profile Picture</p>
        <p className="font-label-data text-label-data text-on-surface-variant text-sm">Click to upload (max 2MB)</p>
      </div>
    </div>
  );
}