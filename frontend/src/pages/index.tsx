import { FormEvent, useState } from "react";
import Link from "next/link";
import { processText, ProcessResponse } from "@/lib/api";

const MAX_INPUT_LENGTH = 10_000;

export default function Home() {
  const [text, setText] = useState("");
  const [result, setResult] = useState<ProcessResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [copied, setCopied] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!text.trim()) {
      setError("Enter some text before processing.");
      setResult(null);
      return;
    }

    setIsProcessing(true);
    setError(null);
    setResult(null);
    setCopied(false);
    try {
      setResult(await processText(text));
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Something went wrong. Please try again.",
      );
    } finally {
      setIsProcessing(false);
    }
  }

  function clearForm() {
    setText("");
    setResult(null);
    setError(null);
    setCopied(false);
  }

  async function copyResult() {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(JSON.stringify(result, null, 2));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setError("Could not access the clipboard. You can still select and copy the JSON.");
    }
  }

  return (
    <main className="app-shell">
      <header className="topbar">
        <Link className="brand" href="/" aria-label="SmartJSON home">
          <span className="brand-mark" aria-hidden="true">&#123; &#125;</span>
          <span>smart<span className="brand-accent">json</span></span>
        </Link>
        <span className="topbar-label"><span className="status-dot" /> Deterministic text utility</span>
      </header>

      <section className="workspace" aria-labelledby="page-title">
        <div className="intro">
          <p className="eyebrow">TEXT PROCESSOR <span>·</span> API READY</p>
          <h1 id="page-title">Make sense of<br /><span>your text.</span></h1>
          <p className="intro-copy">Turn plain text into clean, structured data. Paste your content and SmartJSON will normalize it and return useful stats.</p>
        </div>

        <div className="workbench">
          <form className="input-panel" onSubmit={handleSubmit}>
            <div className="panel-heading">
              <label htmlFor="source-text">Your input</label>
              <span className="format-tag">PLAIN TEXT</span>
            </div>
            <textarea
              id="source-text"
              name="text"
              value={text}
              onChange={(event) => {
                setText(event.target.value.slice(0, MAX_INPUT_LENGTH));
                if (error) setError(null);
              }}
              maxLength={MAX_INPUT_LENGTH}
              placeholder={'Paste or type something here…\n\nFor example: “John purchased 5 laptops for 2500000 naira.”'}
              aria-describedby="input-hint character-count"
              disabled={isProcessing}
            />
            <div className="input-meta">
              <span id="input-hint">Up to 10,000 characters</span>
              <span id="character-count" aria-live="polite">{text.length.toLocaleString()} / 10,000</span>
            </div>
            <div className="form-actions">
              <button className="button button-primary" type="submit" disabled={isProcessing}>
                {isProcessing ? <><span className="spinner" aria-hidden="true" /> Processing…</> : <>Process input <span aria-hidden="true">↗</span></>}
              </button>
              <button className="button button-quiet" type="button" onClick={clearForm} disabled={isProcessing || (!text && !result && !error)}>Clear</button>
              <span className="private-note"><span aria-hidden="true">⌑</span> Processed by our API</span>
            </div>
            {error && <p className="feedback feedback-error" role="alert">{error}</p>}
          </form>

          <section className="output-panel" aria-labelledby="output-title">
            <div className="panel-heading output-heading">
              <h2 id="output-title">Structured output</h2>
              <span className={`result-status ${result ? "is-success" : ""}`}><span className="status-dot" /> {result ? "SUCCESS" : isProcessing ? "RUNNING" : "READY"}</span>
            </div>
            {result ? (
              <>
                <div className="result-summary" aria-label="Processing statistics">
                  <div><span>WORDS</span><strong>{result.data.word_count.toLocaleString()}</strong></div>
                  <div><span>CHARACTERS</span><strong>{result.data.character_count.toLocaleString()}</strong></div>
                  <div><span>LINES</span><strong>{result.data.line_count.toLocaleString()}</strong></div>
                </div>
                <pre className="json-output"><code>{JSON.stringify(result, null, 2)}</code></pre>
                <div className="output-footer">
                  <span><span className="json-indicator" /> JSON</span>
                  <button className="copy-button" type="button" onClick={copyResult} aria-label="Copy JSON response">
                    {copied ? "Copied ✓" : <><span aria-hidden="true">▣</span> Copy JSON</>}
                  </button>
                </div>
              </>
            ) : (
              <div className="empty-output" aria-live="polite">
                <div className="empty-icon" aria-hidden="true"><span>{"{ }"}</span><i /></div>
                <p>{isProcessing ? "Working on your text…" : "Your JSON will appear here"}</p>
                <span>{isProcessing ? "Normalizing and counting words, characters, and lines." : "Add text on the left and run your first process."}</span>
              </div>
            )}
          </section>
        </div>

        <footer className="page-footer"><span>SMARTJSON <span className="footer-divider">/</span> SIMPLE INPUT, STRUCTURED OUTPUT</span><span>FastAPI <b>·</b> Next.js</span></footer>
      </section>
    </main>
  );
}
