import {
  Snowflake,
  Droplets,
  Zap,
  Sparkles,
  Laptop,
  Car,
  Wrench,
  HeartHandshake,
} from 'lucide-react';

const ICON_MAP = {
  'Home Appliance Repair': Snowflake,
  Plumbing: Droplets,
  Electrical: Zap,
  'Home Cleaning': Sparkles,
  'IT & Tech Support': Laptop,
  'Auto Care': Car,
  'Beauty & Wellness': HeartHandshake,
};

export default function CategoryIcon({ category, className = 'h-5 w-5' }) {
  const IconComponent = ICON_MAP[category] || Wrench;
  return <IconComponent className={className} />;
}
