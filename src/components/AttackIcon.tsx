import {
  Anchor,
  ArrowUpRight,
  Crosshair,
  Flame,
  Hammer,
  RefreshCw,
  Shield,
  Sparkles,
  Sword,
  Swords,
} from 'lucide-react';
import { AttackDefinition } from '../game/types';

interface AttackIconProps {
  iconKey: AttackDefinition['iconKey'];
  className?: string;
  color?: string;
}

export function AttackIcon({ iconKey, className = 'w-5 h-5', color }: AttackIconProps) {
  const style = color ? { color } : undefined;
  switch (iconKey) {
    case 'sword':
      return <Sword className={className} style={style} />;
    case 'shield':
      return <Shield className={className} style={style} />;
    case 'lance':
      return <ArrowUpRight className={className} style={style} />;
    case 'whirlwind':
      return <RefreshCw className={className} style={style} />;
    case 'dagger':
      return <Swords className={className} style={style} />;
    case 'hammer':
      return <Hammer className={className} style={style} />;
    case 'flame':
      return <Flame className={className} style={style} />;
    case 'chain':
      return <Anchor className={className} style={style} />;
    case 'arrows':
      return <Crosshair className={className} style={style} />;
    case 'judgment':
      return <Sparkles className={className} style={style} />;
  }
}
