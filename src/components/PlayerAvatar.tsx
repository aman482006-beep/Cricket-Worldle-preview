import type {Cricketer} from '../types/cricket';
import {AnimatedCricketerAvatar} from './AnimatedCricketerAvatar';

interface PlayerAvatarProps {
  player: Cricketer;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  /** Neutral mode renders animated portrait in neutral training jersey so autocomplete never leaks country/role */
  neutralFallback?: boolean;
  className?: string;
}

export function PlayerAvatar({
  player,
  size = 'md',
  neutralFallback = false,
  className = '',
}: PlayerAvatarProps) {
  const dims =
    size === 'xs'
      ? 'w-7 h-7 rounded-full'
      : size === 'sm'
        ? 'w-9 h-9 rounded-xl'
        : size === 'lg'
          ? 'w-24 h-24 sm:w-28 sm:h-28 rounded-2xl'
          : 'w-12 h-12 rounded-xl';

  return (
    <div
      className={`relative shrink-0 overflow-hidden bg-[#FFF7D6] dark:bg-[#312948] border-2 border-[#14121D] dark:border-[#463A66] ${dims} ${className}`}
    >
      <AnimatedCricketerAvatar player={player} size={size} neutral={neutralFallback} />
    </div>
  );
}
