import React, { useState } from 'react';
import { User } from 'lucide-react';

const isImageUrl = (avatar?: string | null): boolean =>
  Boolean(avatar && /^(https?:\/\/|data:image\/|\/)/i.test(avatar.trim()));

interface UserAvatarProps {
  avatar?: string | null;
  fullName?: string | null;
  className?: string;
  emojiClassName?: string;
  iconSize?: number;
}

export const UserAvatar: React.FC<UserAvatarProps> = ({
  avatar,
  fullName,
  className = 'w-8 h-8 rounded-lg text-xs',
  emojiClassName = 'text-base',
  iconSize = 14,
}) => {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const trimmedAvatar = avatar?.trim() || '';
  const showImage = isImageUrl(trimmedAvatar) && failedSrc !== trimmedAvatar;

  return (
    <div
      className={`bg-primary/10 border border-primary/20 flex items-center justify-center text-primary font-semibold shrink-0 overflow-hidden ${className}`}
    >
      {showImage ? (
        <img
          src={trimmedAvatar}
          alt={fullName || 'User avatar'}
          onError={() => setFailedSrc(trimmedAvatar)}
          className="w-full h-full object-cover"
        />
      ) : trimmedAvatar && !isImageUrl(trimmedAvatar) ? (
        <span className={emojiClassName} aria-hidden="true">
          {trimmedAvatar}
        </span>
      ) : fullName ? (
        fullName.charAt(0).toUpperCase()
      ) : (
        <User size={iconSize} />
      )}
    </div>
  );
};

export default UserAvatar;
