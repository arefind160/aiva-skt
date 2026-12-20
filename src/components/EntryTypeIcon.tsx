import {
  Award,
  Globe,
  HardDrive,
  KeyRound,
  Monitor,
  Network,
  Router,
  Server,
  Terminal,
} from 'lucide-react';
import { EntryCategory } from '../types/vault';

interface EntryTypeIconProps {
  category: EntryCategory;
  subType?: string;
  className?: string;
}

export function EntryTypeIcon({ category, subType = '', className = 'w-4 h-4' }: EntryTypeIconProps) {
  const lower = subType.toLowerCase();

  if (category === 'session') {
    if (lower.includes('ssh')) return <Terminal className={className} />;
    if (lower.includes('http') || lower.includes('web')) return <Globe className={className} />;
    return <Monitor className={className} />;
  }
  if (category === 'asset') {
    if (lower.includes('router') || lower.includes('switch') || lower.includes('firewall')) {
      return <Router className={className} />;
    }
    if (lower.includes('server') || lower.includes('vm') || lower.includes('virtual')) {
      return <Server className={className} />;
    }
    return <HardDrive className={className} />;
  }
  if (category === 'credential') {
    return <KeyRound className={className} />;
  }
  if (category === 'network') {
    return <Network className={className} />;
  }
  return <Award className={className} />;
}
