import { EntryInspector } from './EntryInspector';
import {
  DeviceHandover,
  HelpdeskTicket,
  MaintenanceRecord,
  PartReplacementLog,
  ServiceReport,
  VaultEntry,
  VaultFolder,
} from '../types/vault';

interface EntryDetailDrawerProps {
  entry: VaultEntry | null;
  folders: VaultFolder[];
  allEntries: VaultEntry[];
  partReplacementLogs?: PartReplacementLog[];
  maintenanceRecords?: MaintenanceRecord[];
  serviceReports?: ServiceReport[];
  deviceHandovers?: DeviceHandover[];
  helpdeskTickets?: HelpdeskTicket[];
  onClose: () => void;
  onEdit: (entry: VaultEntry) => void;
  onDuplicate: (entry: VaultEntry) => void;
  onDelete: (entryId: string) => void;
  onToggleFavorite: (entryId: string) => void;
  onSelectRelatedEntry: (entry: VaultEntry) => void;
  onCreatePartReplacement?: (entry: VaultEntry) => void;
  onCreateMaintenance?: (entry: VaultEntry) => void;
  onOpenRepairModule?: (
    page: 'inv_outbound' | 'maintenance' | 'service_reports' | 'device_handovers'
  ) => void;
  hideCredentials?: boolean;
}

export function EntryDetailDrawer({
  entry,
  folders,
  allEntries,
  partReplacementLogs,
  maintenanceRecords,
  serviceReports,
  deviceHandovers,
  helpdeskTickets,
  onClose,
  onEdit,
  onDuplicate,
  onDelete,
  onToggleFavorite,
  onSelectRelatedEntry,
  onCreatePartReplacement,
  onCreateMaintenance,
  onOpenRepairModule,
  hideCredentials = false,
}: EntryDetailDrawerProps) {
  if (!entry) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-zinc-950/50 backdrop-blur-[1px]">
      <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />
      <div className="relative z-10 h-full w-full max-w-[520px] bg-white shadow-2xl dark:bg-zinc-900">
        <EntryInspector
          entry={entry}
          folders={folders}
          allEntries={allEntries}
          partReplacementLogs={partReplacementLogs}
          maintenanceRecords={maintenanceRecords}
          serviceReports={serviceReports}
          deviceHandovers={deviceHandovers}
          helpdeskTickets={helpdeskTickets}
          onEdit={(item) => {
            onClose();
            onEdit(item);
          }}
          onDuplicate={onDuplicate}
          onDelete={(id) => {
            onDelete(id);
            onClose();
          }}
          onToggleFavorite={onToggleFavorite}
          onSelectRelatedEntry={onSelectRelatedEntry}
          onCreatePartReplacement={
            onCreatePartReplacement
              ? (item) => {
                  onClose();
                  onCreatePartReplacement(item);
                }
              : undefined
          }
          onCreateMaintenance={
            onCreateMaintenance
              ? (item) => {
                  onClose();
                  onCreateMaintenance(item);
                }
              : undefined
          }
          onOpenRepairModule={
            onOpenRepairModule
              ? (page) => {
                  onClose();
                  onOpenRepairModule(page);
                }
              : undefined
          }
          onCloseMobile={onClose}
          hideCredentials={hideCredentials}
        />
      </div>
    </div>
  );
}
