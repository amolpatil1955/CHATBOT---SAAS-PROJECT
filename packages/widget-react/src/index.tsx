'use client';

/**
 * @chatbot-pro/widget-react — React SDK for the customer chat widget.
 *
 * Mounts the framework-agnostic widget core into the page and tears it down on
 * unmount. Re-initializes when `publicKey` changes; other prop changes take
 * effect on the next mount.
 */
import { init } from '@chatbot-pro/widget-sdk';
import { useEffect, useRef } from 'react';

import type { InitOptions } from '@chatbot-pro/widget-sdk';

export type ChatBotProWidgetProps = InitOptions;

export function ChatBotProWidget(props: ChatBotProWidgetProps): null {
  const { publicKey } = props;
  const optionsRef = useRef(props);
  optionsRef.current = props;

  useEffect(() => {
    const handle = init({ ...optionsRef.current, publicKey });
    return () => handle.destroy();
  }, [publicKey]);

  return null;
}

export { init } from '@chatbot-pro/widget-sdk';
export type {
  InitOptions,
  WidgetHandle,
  ThemeMode,
  Position,
  PublicWidgetConfig,
} from '@chatbot-pro/widget-sdk';
