import React from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { DocumentArrowDownIcon } from '@heroicons/react/24/outline';

export default function MarkdownViewer({ markdownContent, onClear, onDownloadPdf }) {
  if (!markdownContent) return null;

  // Define emojis that indicate main headings
  const mainHeadingEmojis = ['🛡', '📋', '🚨', '🛰', '✅', '🛠', '🏁'];

  // Custom heading renderer
  const customComponents = {
    h1: ({ children, ...props }) => {
      const text = children[0]?.props?.children || children[0] || '';
      return (
        <h1
          {...props}
          className="mt-6 mb-4 text-4xl font-extrabold dark:text-white"
        >
          {children}
        </h1>
      );
    },
    h2: ({ children, ...props }) => {
      const text = children[0]?.props?.children || children[0] || '';
      return (
        <h2
          {...props}
          className="mt-5 mb-3 text-3xl font-bold dark:text-white"
        >
          {children}
        </h2>
      );
    },
    h3: ({ children, ...props }) => {
      const text = children[0]?.props?.children || children[0] || '';
      return (
        <h3
          {...props}
          className="mt-4 mb-2 text-2xl font-semibold dark:text-white"
        >
          {children}
        </h3>
      );
    },
  };
  

  return (
    <div className="mt-8">
      <div className="flex items-center justify-between border-t border-gray-200 pt-6 dark:border-gray-700">
          <h3 className="text-lg font-bold tracking-tight">Scan Report Details</h3>
          <div className="flex items-center gap-2">
            <button 
              onClick={onDownloadPdf}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-3 py-2 text-sm font-semibold text-white shadow-sm hover:bg-blue-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
            >
              <DocumentArrowDownIcon className="h-4 w-4" />
              Download PDF
            </button>
            <button onClick={onClear} className="text-sm font-semibold text-blue-600 hover:underline">
                Close Viewer
            </button>
          </div>
      </div>
      <div className="prose prose-sm max-w-none mt-4 rounded-lg bg-gray-50 p-4 dark:bg-gray-900/50 dark:prose-invert">
        <ReactMarkdown
          remarkPlugins={[remarkGfm]}
          components={customComponents}
        >
          {markdownContent}
        </ReactMarkdown>
      </div>
    </div>
  );
}