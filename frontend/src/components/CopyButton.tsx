import { useEffect, useState } from "react";
import { copyText } from "../utils";
import { CheckIcon, CopyIcon } from "./Icons";
import { useToast } from "./Toast";

type Props = { text: string; variant?: "primary" | "secondary"; label?: string };

export function CopyButton({ text, variant = "secondary", label = "Copy" }: Props) {
  const [copied, setCopied] = useState(false);
  const notify = useToast();

  useEffect(() => {
    if (!copied) return;
    const id = setTimeout(() => setCopied(false), 1600);
    return () => clearTimeout(id);
  }, [copied]);

  async function handleClick() {
    if (await copyText(text)) {
      setCopied(true);
      notify("Link copied to clipboard");
    } else {
      notify("Couldn't copy. Select the link and copy it manually.", "error");
    }
  }

  return (
    <button type="button" className={`btn btn-${variant} btn-sm`} onClick={handleClick} aria-label={`${label} ${text}`}>
      {copied ? <CheckIcon size={16} /> : <CopyIcon size={16} />}
      <span>{copied ? "Copied" : label}</span>
    </button>
  );
}
