import Markdown from "react-markdown";

/** Text of a model: no raw HTML, no remote images, and only web links. */
export function ModelText({ children }: { children: string }) {
  return (
    <div className="grid gap-3 leading-7 wrap-anywhere [&_blockquote]:border-l-2 [&_blockquote]:pl-3 [&_ol]:list-decimal [&_ol]:pl-6 [&_ul]:list-disc [&_ul]:pl-6">
      <Markdown
        skipHtml
        disallowedElements={["img", "h1", "h2", "h3", "h4", "h5", "h6"]}
        unwrapDisallowed
        urlTransform={(url) => (/^https?:\/\//i.test(url) ? url : "")}
        components={{
          a: ({ href, children }) =>
            href ? <a href={href} target="_blank" rel="noopener noreferrer nofollow" className="underline underline-offset-4">{children}</a> : <>{children}</>,
        }}
      >
        {children}
      </Markdown>
    </div>
  );
}
