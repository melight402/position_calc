import React, { useState } from 'react';
import { Copy, Check } from 'lucide-react';

interface CopyValueButtonProps {
  value: string;
  title?: string;
  copiedTitle?: string;
  className?: string;
  iconSize?: 'xs' | 'sm';
  disabled?: boolean;
}

function fallbackCopyText(text: string) {
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);
  textarea.select();
  try {
    document.execCommand('copy');
  } catch {
    // Ignore
  }
  document.body.removeChild(textarea);
}

export const CopyValueButton: React.FC<CopyValueButtonProps> = ({
  value,
  title = 'Скопировать',
  copiedTitle = 'Скопировано!',
  className = '',
  iconSize = 'sm',
  disabled = false,
}) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (disabled || !value) return;

    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(value);
      } else {
        fallbackCopyText(value);
      }
    } catch {
      fallbackCopyText(value);
    }

    setCopied(true);
    window.setTimeout(() => setCopied(false), 1400);
  };

  const iconDims = iconSize === 'xs' ? 'w-3 h-3' : 'w-3.5 h-3.5';

  return (
    <button
      type="button"
      onClick={handleCopy}
      disabled={disabled || !value}
      title={copied ? copiedTitle : title}
      aria-label={copied ? copiedTitle : title}
      className={`inline-flex items-center justify-center rounded-md p-1 transition cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${
        copied
          ? 'text-[#0ECB81] bg-[#0ECB81]/15'
          : 'text-[var(--text-muted)] hover:text-[var(--accent-gold-text)] hover:bg-[var(--bg-surface)]'
      } ${className}`}
    >
      {copied ? <Check className={iconDims} /> : <Copy className={iconDims} />}
    </button>
  );
};
