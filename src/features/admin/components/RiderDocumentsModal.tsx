import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  X,
  Upload,
  Trash2,
  ExternalLink,
  CheckCircle2,
  XCircle,
  FileText,
  Loader2,
  Save,
} from 'lucide-react';
import { adminService } from '../services/admin-service';
import { useToast } from '../../../hooks/useToast';
import { cn } from '../../../utils/cn';

interface RiderDocumentsModalProps {
  riderId: string | null;
  onClose: () => void;
}

type DocType = 'LICENSE' | 'RC' | 'INSURANCE' | 'AADHAAR' | 'PHOTO';

const DOC_SLOTS: Array<{ type: DocType; label: string; field: string }> = [
  { type: 'LICENSE', label: 'Driving License', field: 'licenseDocUrl' },
  { type: 'RC', label: 'Vehicle RC', field: 'rcDocUrl' },
  { type: 'INSURANCE', label: 'Vehicle Insurance', field: 'insuranceDocUrl' },
  { type: 'AADHAAR', label: 'Aadhaar / Govt ID', field: 'aadhaarDocUrl' },
  { type: 'PHOTO', label: 'Rider Profile Photo', field: 'photoUrl' },
];

export const RiderDocumentsModal: React.FC<RiderDocumentsModalProps> = ({ riderId, onClose }) => {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const [uploadingDoc, setUploadingDoc] = useState<DocType | null>(null);
  const [vehicleType, setVehicleType] = useState<'BICYCLE' | 'MOTORBIKE'>('MOTORBIKE');
  const [vehiclePlateNumber, setVehiclePlateNumber] = useState('');
  const [licenseNumber, setLicenseNumber] = useState('');
  const [rcNumber, setRcNumber] = useState('');
  const [rejectionReason, setRejectionReason] = useState('');

  const { data: rider, isLoading } = useQuery({
    queryKey: ['admin', 'rider-docs', riderId],
    queryFn: () => adminService.getRiderDocuments(riderId!),
    enabled: Boolean(riderId),
  });

  useEffect(() => {
    if (rider) {
      setVehicleType(rider.vehicleType || 'MOTORBIKE');
      setVehiclePlateNumber(rider.vehiclePlateNumber || '');
      setLicenseNumber(rider.licenseNumber || '');
      setRcNumber(rider.rcNumber || '');
    }
  }, [rider]);

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ['admin', 'rider-docs', riderId] });
    queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
    queryClient.invalidateQueries({ queryKey: ['admin', 'pending-riders'] });
    queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] });
  };

  const saveDetailsMutation = useMutation({
    mutationFn: () =>
      adminService.updateRiderDetails(riderId!, {
        vehicleType,
        vehiclePlateNumber: vehiclePlateNumber.trim() || null,
        licenseNumber: licenseNumber.trim() || null,
        rcNumber: rcNumber.trim() || null,
      }),
    onSuccess: () => {
      invalidateAll();
      showToast({ type: 'success', title: 'Rider Details Saved', description: 'Vehicle & document numbers updated.' });
    },
    onError: (err: any) => {
      showToast({ type: 'error', title: 'Save Failed', description: err.message || 'Could not update rider details.' });
    },
  });

  const deleteDocMutation = useMutation({
    mutationFn: (docType: DocType) => adminService.deleteRiderDocument(riderId!, docType),
    onSuccess: () => {
      invalidateAll();
      showToast({ type: 'success', title: 'Document Removed', description: 'Rider document deleted.' });
    },
  });

  const approveMutation = useMutation({
    mutationFn: ({ approve, reason }: { approve: boolean; reason?: string }) =>
      adminService.approveRider(riderId!, approve, reason),
    onSuccess: (_data, vars) => {
      invalidateAll();
      showToast({
        type: 'success',
        title: vars.approve ? 'Rider Approved' : 'Rider Rejected',
        description: 'Notification sent to the rider.',
      });
      setRejectionReason('');
    },
  });

  const handleUpload = async (docType: DocType, file?: File) => {
    if (!file || !riderId) return;
    setUploadingDoc(docType);
    try {
      await adminService.uploadRiderDocument(riderId, docType, file);
      invalidateAll();
      showToast({ type: 'success', title: 'Document Uploaded', description: `${docType} uploaded successfully.` });
    } catch (err: any) {
      showToast({ type: 'error', title: 'Upload Failed', description: err.message || 'Could not upload document.' });
    } finally {
      setUploadingDoc(null);
    }
  };

  if (!riderId) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="w-full max-w-3xl rounded-2xl border border-border-primary bg-bg-secondary shadow-high overflow-hidden my-6 text-xs">
        {/* Header */}
        <div className="px-6 py-4 border-b border-border-primary flex items-center justify-between bg-bg-tertiary/40">
          <div>
            <h2 className="text-base font-extrabold text-text-primary font-heading">
              Rider KYC & Documents — {rider?.fullName || 'Loading...'}
            </h2>
            {rider && (
              <p className="text-[11px] text-text-secondary mt-0.5">
                {rider.user?.phone || rider.user?.email} • Status:{' '}
                <span className={rider.isApproved ? 'text-brand-emerald font-bold' : 'text-amber-600 font-bold'}>
                  {rider.isApproved ? 'VERIFIED' : 'PENDING APPROVAL'}
                </span>
              </p>
            )}
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl hover:bg-bg-tertiary text-text-secondary cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {isLoading ? (
          <div className="py-16 flex justify-center">
            <Loader2 className="h-6 w-6 animate-spin text-brand-emerald" />
          </div>
        ) : (
          <div className="p-6 space-y-6 max-h-[80vh] overflow-y-auto">
            {/* Vehicle & ID Numbers */}
            <div className="p-4 rounded-xl border border-border-primary bg-bg-tertiary/30 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-extrabold text-text-primary uppercase tracking-wider">
                  Vehicle & Document Numbers
                </h3>
                <button
                  onClick={() => saveDetailsMutation.mutate()}
                  disabled={saveDetailsMutation.isPending}
                  className="px-3 py-1.5 rounded-lg bg-brand-emerald hover:bg-brand-emerald-hover text-white font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  <Save className="h-3.5 w-3.5" />
                  {saveDetailsMutation.isPending ? 'Saving...' : 'Save Numbers'}
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div>
                  <label className="text-[10px] font-bold text-text-secondary uppercase block mb-1">Vehicle</label>
                  <select
                    value={vehicleType}
                    onChange={(e) => setVehicleType(e.target.value as any)}
                    className="w-full px-3 py-2 border border-border-primary rounded-lg bg-bg-secondary text-text-primary font-semibold"
                  >
                    <option value="MOTORBIKE">Motorbike</option>
                    <option value="BICYCLE">Bicycle</option>
                  </select>
                </div>
                <div>
                  <label className="text-[10px] font-bold text-text-secondary uppercase block mb-1">Plate Number</label>
                  <input
                    type="text"
                    value={vehiclePlateNumber}
                    onChange={(e) => setVehiclePlateNumber(e.target.value)}
                    placeholder="CG-06-XX-1234"
                    className="w-full px-3 py-2 border border-border-primary rounded-lg bg-bg-secondary text-text-primary font-semibold"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-text-secondary uppercase block mb-1">License No.</label>
                  <input
                    type="text"
                    value={licenseNumber}
                    onChange={(e) => setLicenseNumber(e.target.value)}
                    placeholder="DL Number"
                    className="w-full px-3 py-2 border border-border-primary rounded-lg bg-bg-secondary text-text-primary font-semibold"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-text-secondary uppercase block mb-1">RC Number</label>
                  <input
                    type="text"
                    value={rcNumber}
                    onChange={(e) => setRcNumber(e.target.value)}
                    placeholder="RC Number"
                    className="w-full px-3 py-2 border border-border-primary rounded-lg bg-bg-secondary text-text-primary font-semibold"
                  />
                </div>
              </div>
            </div>

            {/* 5 Document Upload Cards */}
            <div className="space-y-3">
              <h3 className="text-xs font-extrabold text-text-primary uppercase tracking-wider">
                Upload / Verify Documents (Images or PDF, max 10MB)
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {DOC_SLOTS.map((slot) => {
                  const url: string | null = rider?.[slot.field] || null;
                  const isPdf = url?.toLowerCase().endsWith('.pdf');
                  const isBusy = uploadingDoc === slot.type;

                  return (
                    <div
                      key={slot.type}
                      className="p-3.5 rounded-xl border border-border-primary bg-bg-tertiary/30 flex flex-col justify-between gap-3"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-extrabold text-text-primary flex items-center gap-1.5">
                          <FileText className="h-4 w-4 text-brand-emerald" />
                          {slot.label}
                        </span>
                        <span
                          className={cn(
                            'px-2 py-0.5 rounded-full text-[9px] font-extrabold uppercase',
                            url
                              ? 'bg-brand-emerald/15 text-brand-emerald'
                              : 'bg-amber-500/15 text-amber-600'
                          )}
                        >
                          {url ? 'Uploaded' : 'Missing'}
                        </span>
                      </div>

                      {url && (
                        <div className="rounded-lg overflow-hidden border border-border-primary bg-bg-secondary h-28 flex items-center justify-center relative">
                          {isPdf ? (
                            <a
                              href={url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex flex-col items-center gap-1 text-brand-emerald font-bold hover:underline"
                            >
                              <FileText className="h-8 w-8" />
                              <span>Open PDF Document</span>
                            </a>
                          ) : (
                            <img src={url} alt={slot.label} className="w-full h-full object-cover" />
                          )}
                          <a
                            href={url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="absolute top-2 right-2 p-1.5 rounded-lg bg-black/60 text-white hover:bg-black/80"
                            title="Open full size"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                        </div>
                      )}

                      <div className="flex items-center gap-2">
                        <label className="flex-1 py-2 px-3 rounded-lg bg-brand-emerald/10 hover:bg-brand-emerald/20 text-brand-emerald font-bold flex items-center justify-center gap-1.5 cursor-pointer border border-brand-emerald/30">
                          {isBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
                          <span>{isBusy ? 'Uploading...' : url ? 'Replace File' : 'Upload File'}</span>
                          <input
                            type="file"
                            accept="image/*,.pdf"
                            onChange={(e) => handleUpload(slot.type, e.target.files?.[0])}
                            className="hidden"
                            disabled={isBusy}
                          />
                        </label>
                        {url && (
                          <button
                            onClick={() => {
                              if (confirm(`Remove ${slot.label}?`)) {
                                deleteDocMutation.mutate(slot.type);
                              }
                            }}
                            className="p-2 rounded-lg border border-status-error/30 text-status-error hover:bg-status-error/10 cursor-pointer"
                            title="Remove document"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* KYC Approval Action Bar */}
            <div className="p-4 rounded-xl border border-border-primary bg-bg-tertiary/40 space-y-3">
              <span className="text-[10px] font-extrabold text-text-secondary uppercase tracking-wider block">
                KYC Decision (Sends Notification to Rider)
              </span>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={rejectionReason}
                  onChange={(e) => setRejectionReason(e.target.value)}
                  placeholder="Optional rejection reason (e.g. Blurry DL photo)"
                  className="flex-1 px-3 py-2 border border-border-primary rounded-xl bg-bg-secondary text-text-primary font-semibold"
                />
                <button
                  onClick={() => approveMutation.mutate({ approve: false, reason: rejectionReason.trim() || undefined })}
                  disabled={approveMutation.isPending}
                  className="px-4 py-2 rounded-xl border border-status-error/40 text-status-error hover:bg-status-error/10 font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <XCircle className="h-4 w-4" />
                  Reject
                </button>
                <button
                  onClick={() => approveMutation.mutate({ approve: true })}
                  disabled={approveMutation.isPending}
                  className="px-5 py-2 rounded-xl bg-brand-emerald hover:bg-brand-emerald-hover text-white font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  Approve Rider KYC
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default RiderDocumentsModal;
