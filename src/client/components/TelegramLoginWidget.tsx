import { useEffect, useRef } from "react";

export type TelegramLoginData = Record<string, string | number> & {
  id: number;
  first_name: string;
  auth_date: number;
  hash: string;
};

declare global {
  interface Window {
    onRoadwiseTelegramAuth?: (user: TelegramLoginData) => void;
  }
}

type Props = {
  botUsername: string;
  onAuth: (user: TelegramLoginData) => void;
  onError: () => void;
};

export function TelegramLoginWidget({ botUsername, onAuth, onError }: Props) {
  const container = useRef<HTMLDivElement>(null);
  const onAuthRef = useRef(onAuth);
  const onErrorRef = useRef(onError);
  onAuthRef.current = onAuth;
  onErrorRef.current = onError;

  useEffect(() => {
    const element = container.current;
    if (!element) return;

    const handleAuth = (user: TelegramLoginData) => onAuthRef.current(user);
    window.onRoadwiseTelegramAuth = handleAuth;

    const script = document.createElement("script");
    script.async = true;
    script.src = "https://telegram.org/js/telegram-widget.js?22";
    script.setAttribute("data-telegram-login", botUsername);
    script.setAttribute("data-size", "large");
    script.setAttribute("data-userpic", "false");
    script.setAttribute("data-lang", "uk");
    script.setAttribute("data-onauth", "onRoadwiseTelegramAuth(user)");
    script.onerror = () => onErrorRef.current();
    element.append(script);

    return () => {
      script.remove();
      if (window.onRoadwiseTelegramAuth === handleAuth) delete window.onRoadwiseTelegramAuth;
    };
  }, [botUsername]);

  return <div className="client-telegram-widget" ref={container} />;
}
