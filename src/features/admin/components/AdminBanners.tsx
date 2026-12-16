import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Image as ImageIcon,
  Plus,
  Upload,
  Trash2,
  Edit3,
  Eye,
  EyeOff,
  Loader2,
  ExternalLink,
  X,
} from 'lucide-react';
import { adminService } from '../services/admin-service';
import { useToast } from '../../../hooks/useToast';
import { cn } from '../../../utils/cn';

interface BannerFormState {
  title: string;
  imageUrl: string;
  linkType: 'CATEGORY' | 'PRODUCT' | 'STORE' | 'EXTERNAL';
  linkTarget: string;
  isActive: boolean;
  displayOrder: number;
  startsAt: string;
  endsAt: string;
}

const emptyForm: BannerFormState = {
  title: '',
  imageUrl: '',
  linkType: 'CATEGORY',
  linkTarget: 'all',
  isActive: true,
  displayOrder: 0,
  startsAt: '',
  endsAt: '',
};

export const AdminBanners: React.FC = () => {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<BannerFormState>(emptyForm);
  const [isUploading, setIsUploading] = useState(false);

  const { data: banners = [], isLoading } = useQuery({
    queryKey: ['admin', 'banners'],
    queryFn: () => adminService.getBanners(),
  });

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        title: form.title.trim(),
        imageUrl: form.imageUrl.trim(),
        linkType: form.linkType,
        linkTarget: form.linkTarget.trim(),
        isActive: form.isActive,
        displayOrder: Number(form.displayOrder) || 0,
        startsAt: form.startsAt ? new Date(form.startsAt).toISOString() : null,
        endsAt: form.endsAt ? new Date(form.endsAt).toISOString() : null,
      };
      if (editingId) {
        return adminService.updateBanner(editingId, payload);
      }
      return adminService.createBanner(payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'banners'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] });
      showToast({
        type: 'success',
        title: editingId ? 'Banner Updated' : 'Banner Created',
        description: 'Customer Home carousel will reflect this banner immediately.',
      });
      setShowForm(false);
      setEditingId(null);
      setForm(emptyForm);
    },
    onError: (err: any) => {
      showToast({
        type: 'error',
        title: 'Failed to Save Banner',
        description: err.message || 'Check fields and try again.',
      });
    },
  });

  const toggleMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      adminService.updateBanner(id, { isActive }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'banners'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => adminService.deleteBanner(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'banners'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] });
      showToast({ type: 'success', title: 'Banner Deleted', description: 'Removed from customer home carousel.' });
    },
  });

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploading(true);
    try {
      const res = await adminService.uploadBannerImage(file);
      setForm((prev) => ({ ...prev, imageUrl: res.url }));
      showToast({ type: 'success', title: 'Image Uploaded', description: 'Banner image uploaded and ready.' });
    } catch (err: any) {
      showToast({ type: 'error', title: 'Upload Failed', description: err.message || 'Could not upload image.' });
    } finally {
      setIsUploading(false);
    }
  };

  const openEdit = (banner: any) => {
    setEditingId(banner.id);
    setForm({
      title: banner.title || '',
      imageUrl: banner.imageUrl || '',
      linkType: banner.linkType || 'CATEGORY',
      linkTarget: banner.linkTarget || '',
      isActive: Boolean(banner.isActive),
      displayOrder: banner.displayOrder ?? 0,
      startsAt: banner.startsAt ? new Date(banner.startsAt).toISOString().slice(0, 16) : '',
      endsAt: banner.endsAt ? new Date(banner.endsAt).toISOString().slice(0, 16) : '',
    });
    setShowForm(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim() || !form.imageUrl.trim() || !form.linkTarget.trim()) {
      showToast({ type: 'error', title: 'Missing Fields', description: 'Title, Image, and Link Target are required.' });
      return;
    }
    saveMutation.mutate();
  };

  return (
    <div className="space-y-6 pb-12 text-xs">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border-primary/60 pb-4">
        <div>
          <h1 className="text-lg font-extrabold text-text-primary font-heading flex items-center gap-2">
            <ImageIcon className="h-5 w-5 text-brand-emerald" />
            Home Carousel Banners
          </h1>
          <p className="text-xs text-text-secondary mt-0.5">
            Upload and manage sliding hero banners shown at the top of the Customer Home screen.
          </p>
        </div>
        <button
          onClick={() => {
            setEditingId(null);
            setForm({ ...emptyForm, displayOrder: banners.length });
            setShowForm(true);
          }}
          className="px-4 py-2.5 rounded-xl bg-brand-emerald hover:bg-brand-emerald-hover text-white font-bold flex items-center gap-2 cursor-pointer transition-all shadow-subtle"
        >
          <Plus className="h-4 w-4" />
          Add New Banner
        </button>
      </div>

      {/* Add / Edit Modal Card */}
      {showForm && (
        <div className="p-6 rounded-2xl border border-brand-emerald/30 bg-bg-secondary shadow-subtle space-y-5">
          <div className="flex items-center justify-between border-b border-border-primary/60 pb-3">
            <h2 className="text-sm font-extrabold text-text-primary">
              {editingId ? 'Edit Banner' : 'Create New Carousel Banner'}
            </h2>
            <button
              onClick={() => setShowForm(false)}
              className="p-1.5 rounded-lg hover:bg-bg-tertiary text-text-secondary cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="space-y-4">
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-text-secondary uppercase">Banner Title</label>
                <input
                  type="text"
                  value={form.title}
                  onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                  placeholder="e.g. Fresh Fruits Mega Sale — Flat 20% Off"
                  className="w-full px-3.5 py-2.5 border border-border-primary rounded-xl bg-bg-tertiary text-text-primary font-semibold focus:outline-none focus:border-brand-emerald"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-text-secondary uppercase">Banner Image (Upload or URL)</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={form.imageUrl}
                    onChange={(e) => setForm((p) => ({ ...p, imageUrl: e.target.value }))}
                    placeholder="https://... or upload an image file"
                    className="flex-1 px-3.5 py-2.5 border border-border-primary rounded-xl bg-bg-tertiary text-text-primary font-semibold focus:outline-none focus:border-brand-emerald"
                  />
                  <label className="px-3.5 py-2.5 rounded-xl bg-brand-emerald/10 text-brand-emerald border border-brand-emerald/30 font-bold flex items-center gap-1.5 cursor-pointer hover:bg-brand-emerald/20 shrink-0">
                    {isUploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                    <span>{isUploading ? 'Uploading...' : 'Upload'}</span>
                    <input type="file" accept="image/*" onChange={handleFileUpload} className="hidden" disabled={isUploading} />
                  </label>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-text-secondary uppercase">Click Link Type</label>
                  <select
                    value={form.linkType}
                    onChange={(e) => setForm((p) => ({ ...p, linkType: e.target.value as any }))}
                    className="w-full px-3 py-2.5 border border-border-primary rounded-xl bg-bg-tertiary text-text-primary font-semibold focus:outline-none"
                  >
                    <option value="CATEGORY">Category Slug</option>
                    <option value="STORE">Store ID</option>
                    <option value="PRODUCT">Product ID / Slug</option>
                    <option value="EXTERNAL">External URL</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-text-secondary uppercase">Link Target</label>
                  <input
                    type="text"
                    value={form.linkTarget}
                    onChange={(e) => setForm((p) => ({ ...p, linkTarget: e.target.value }))}
                    placeholder="e.g. groceries, all, or https://..."
                    className="w-full px-3.5 py-2.5 border border-border-primary rounded-xl bg-bg-tertiary text-text-primary font-semibold focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-text-secondary uppercase">Slide Order</label>
                  <input
                    type="number"
                    value={form.displayOrder}
                    onChange={(e) => setForm((p) => ({ ...p, displayOrder: parseInt(e.target.value) || 0 }))}
                    className="w-full px-3 py-2.5 border border-border-primary rounded-xl bg-bg-tertiary text-text-primary font-semibold focus:outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-text-secondary uppercase">Starts At (Optional)</label>
                  <input
                    type="datetime-local"
                    value={form.startsAt}
                    onChange={(e) => setForm((p) => ({ ...p, startsAt: e.target.value }))}
                    className="w-full px-2.5 py-2.5 border border-border-primary rounded-xl bg-bg-tertiary text-text-primary font-semibold focus:outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-text-secondary uppercase">Ends At (Optional)</label>
                  <input
                    type="datetime-local"
                    value={form.endsAt}
                    onChange={(e) => setForm((p) => ({ ...p, endsAt: e.target.value }))}
                    className="w-full px-2.5 py-2.5 border border-border-primary rounded-xl bg-bg-tertiary text-text-primary font-semibold focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between pt-2">
                <label className="flex items-center gap-2 cursor-pointer font-bold text-text-primary">
                  <input
                    type="checkbox"
                    checked={form.isActive}
                    onChange={(e) => setForm((p) => ({ ...p, isActive: e.target.checked }))}
                    className="h-4 w-4 accent-brand-emerald"
                  />
                  Banner Active (Visible on Customer Home)
                </label>

                <button
                  type="submit"
                  disabled={saveMutation.isPending || isUploading}
                  className="px-6 py-2.5 rounded-xl bg-brand-emerald hover:bg-brand-emerald-hover text-white font-bold cursor-pointer disabled:opacity-60"
                >
                  {saveMutation.isPending ? 'Saving...' : editingId ? 'Update Banner' : 'Publish Banner'}
                </button>
              </div>
            </div>

            {/* Live Preview */}
            <div className="space-y-2">
              <span className="text-[10px] font-bold text-text-secondary uppercase block">Live Home Preview</span>
              <div className="w-full h-56 rounded-2xl border border-dashed border-border-primary bg-bg-tertiary overflow-hidden flex items-center justify-center relative">
                {form.imageUrl ? (
                  <img src={form.imageUrl} alt={form.title || 'Banner preview'} className="w-full h-full object-cover" />
                ) : (
                  <div className="text-center text-text-secondary space-y-1">
                    <ImageIcon className="h-8 w-8 mx-auto opacity-40" />
                    <p className="text-xs font-semibold">Upload a wide banner (recommended 16:5 / 1200×400)</p>
                  </div>
                )}
                {form.title && (
                  <div className="absolute bottom-3 left-3 px-3 py-1 rounded-lg bg-black/60 text-white text-xs font-bold backdrop-blur-xs">
                    {form.title}
                  </div>
                )}
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Banners List */}
      {isLoading ? (
        <div className="py-16 flex justify-center">
          <div className="h-6 w-6 rounded-full border-2 border-brand-emerald border-t-transparent animate-spin" />
        </div>
      ) : banners.length === 0 ? (
        <div className="p-10 rounded-2xl border border-border-primary bg-bg-secondary text-center space-y-2">
          <ImageIcon className="h-10 w-10 mx-auto text-text-secondary opacity-40" />
          <p className="font-bold text-text-primary text-sm">No custom banners yet</p>
          <p className="text-xs text-text-secondary">Add your first banner to activate the live carousel on Customer Home.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {banners.map((b: any) => (
            <div
              key={b.id}
              className="rounded-2xl border border-border-primary bg-bg-secondary overflow-hidden shadow-subtle flex flex-col justify-between"
            >
              <div className="relative h-40 bg-bg-tertiary overflow-hidden">
                <img src={b.imageUrl} alt={b.title} className="w-full h-full object-cover" />
                <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
                  <span
                    className={cn(
                      'px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase backdrop-blur-xs',
                      b.isActive ? 'bg-brand-emerald text-white' : 'bg-slate-800/80 text-slate-200'
                    )}
                  >
                    {b.isActive ? 'Active' : 'Inactive'}
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-black/60 text-white">
                    Order #{b.displayOrder}
                  </span>
                </div>
              </div>

              <div className="p-4 space-y-3">
                <div>
                  <h3 className="font-extrabold text-text-primary text-sm line-clamp-1">{b.title}</h3>
                  <p className="text-[11px] text-text-secondary mt-0.5 flex items-center gap-1">
                    <ExternalLink className="h-3 w-3" />
                    {b.linkType}: <span className="font-bold text-text-primary">{b.linkTarget}</span>
                  </p>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-border-primary/60 gap-2">
                  <button
                    onClick={() => toggleMutation.mutate({ id: b.id, isActive: !b.isActive })}
                    className="px-2.5 py-1.5 rounded-lg border border-border-primary hover:bg-bg-tertiary font-bold flex items-center gap-1 cursor-pointer"
                  >
                    {b.isActive ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                    {b.isActive ? 'Hide' : 'Show'}
                  </button>
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => openEdit(b)}
                      className="p-1.5 rounded-lg border border-border-primary hover:bg-bg-tertiary text-text-primary cursor-pointer"
                      title="Edit Banner"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => {
                        if (confirm(`Delete banner "${b.title}"?`)) {
                          deleteMutation.mutate(b.id);
                        }
                      }}
                      className="p-1.5 rounded-lg border border-status-error/30 text-status-error hover:bg-status-error/10 cursor-pointer"
                      title="Delete Banner"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default AdminBanners;
