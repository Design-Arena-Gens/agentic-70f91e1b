'use client';

import { useState, useRef, useEffect } from 'react';
import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';

interface ColumnConfig {
  width: number;
}

interface PageContent {
  columns: string[][];
}

const MM_TO_PX = 3.7795275591; // 1mm = 3.78px at 96 DPI
const A4_WIDTH_MM = 210;
const A4_HEIGHT_MM = 297;
const A4_WIDTH_PX = Math.round(A4_WIDTH_MM * MM_TO_PX);
const A4_HEIGHT_PX = Math.round(A4_HEIGHT_MM * MM_TO_PX);

export default function Home() {
  const [text, setText] = useState('');
  const [numColumns, setNumColumns] = useState(8);
  const [fontFamily, setFontFamily] = useState('Arial');
  const [fontSize, setFontSize] = useState(12);
  const [lineSpacing, setLineSpacing] = useState(1.5);
  const [marginTop, setMarginTop] = useState(10);
  const [marginRight, setMarginRight] = useState(10);
  const [marginBottom, setMarginBottom] = useState(10);
  const [marginLeft, setMarginLeft] = useState(10);
  const [columnGap, setColumnGap] = useState(5);
  const [widthMode, setWidthMode] = useState<'equal' | 'custom'>('equal');
  const [customWidths, setCustomWidths] = useState<number[]>(Array(12).fill(50));
  const [pages, setPages] = useState<PageContent[]>([]);

  const pagesContainerRef = useRef<HTMLDivElement>(null);

  const layoutText = () => {
    if (!text.trim()) {
      setPages([]);
      return;
    }

    const marginTopPx = marginTop * MM_TO_PX;
    const marginRightPx = marginRight * MM_TO_PX;
    const marginBottomPx = marginBottom * MM_TO_PX;
    const marginLeftPx = marginLeft * MM_TO_PX;
    const columnGapPx = columnGap * MM_TO_PX;

    const contentWidth = A4_WIDTH_PX - marginLeftPx - marginRightPx;
    const contentHeight = A4_HEIGHT_PX - marginTopPx - marginBottomPx;

    let columnWidths: number[];
    if (widthMode === 'equal') {
      const totalGaps = (numColumns - 1) * columnGapPx;
      const availableWidth = contentWidth - totalGaps;
      const singleColWidth = availableWidth / numColumns;
      columnWidths = Array(numColumns).fill(singleColWidth);
    } else {
      const totalCustomWidth = customWidths.slice(0, numColumns).reduce((a, b) => a + b, 0);
      const totalGaps = (numColumns - 1) * columnGapPx;
      const availableWidth = contentWidth - totalGaps;
      columnWidths = customWidths.slice(0, numColumns).map(w => (w / totalCustomWidth) * availableWidth);
    }

    // Create a temporary div to measure text
    const tempDiv = document.createElement('div');
    tempDiv.style.position = 'absolute';
    tempDiv.style.visibility = 'hidden';
    tempDiv.style.fontFamily = fontFamily;
    tempDiv.style.fontSize = `${fontSize}px`;
    tempDiv.style.lineHeight = `${lineSpacing}`;
    tempDiv.style.wordWrap = 'break-word';
    tempDiv.style.wordBreak = 'break-word';
    tempDiv.style.hyphens = 'auto';
    document.body.appendChild(tempDiv);

    const words = text.split(/\s+/);
    const newPages: PageContent[] = [];
    let currentPage: string[][] = Array(numColumns).fill(null).map(() => []);
    let currentColumnIndex = 0;
    let currentColumnHeight = 0;
    let wordIndex = 0;

    while (wordIndex < words.length) {
      const word = words[wordIndex];

      // Test adding this word to current column
      tempDiv.style.width = `${columnWidths[currentColumnIndex]}px`;
      const testText = [...currentPage[currentColumnIndex], word].join(' ');
      tempDiv.textContent = testText;

      const testHeight = tempDiv.offsetHeight;

      if (testHeight <= contentHeight) {
        // Word fits in current column
        currentPage[currentColumnIndex].push(word);
        currentColumnHeight = testHeight;
        wordIndex++;
      } else {
        // Column is full, move to next column
        currentColumnIndex++;

        if (currentColumnIndex >= numColumns) {
          // All columns full, start new page
          newPages.push({ columns: currentPage });
          currentPage = Array(numColumns).fill(null).map(() => []);
          currentColumnIndex = 0;
          currentColumnHeight = 0;
        } else {
          // Move to next column on same page
          currentColumnHeight = 0;
        }
      }
    }

    // Add last page if it has content
    if (currentPage.some(col => col.length > 0)) {
      newPages.push({ columns: currentPage });
    }

    document.body.removeChild(tempDiv);
    setPages(newPages);
  };

  useEffect(() => {
    layoutText();
  }, [text, numColumns, fontFamily, fontSize, lineSpacing, marginTop, marginRight, marginBottom, marginLeft, columnGap, widthMode, customWidths]);

  const exportAsPDF = async () => {
    if (!pagesContainerRef.current) return;

    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
    });

    const pageElements = pagesContainerRef.current.querySelectorAll('.a4-page');

    for (let i = 0; i < pageElements.length; i++) {
      const pageElement = pageElements[i] as HTMLElement;

      const canvas = await html2canvas(pageElement, {
        scale: 2,
        useCORS: true,
        logging: false,
        width: A4_WIDTH_PX,
        height: A4_HEIGHT_PX,
      });

      const imgData = canvas.toDataURL('image/png');

      if (i > 0) {
        pdf.addPage();
      }

      pdf.addImage(imgData, 'PNG', 0, 0, A4_WIDTH_MM, A4_HEIGHT_MM);
    }

    pdf.save('multi-column-layout.pdf');
  };

  const exportAsImage = async () => {
    if (!pagesContainerRef.current) return;

    const pageElements = pagesContainerRef.current.querySelectorAll('.a4-page');

    for (let i = 0; i < pageElements.length; i++) {
      const pageElement = pageElements[i] as HTMLElement;

      const canvas = await html2canvas(pageElement, {
        scale: 2,
        useCORS: true,
        logging: false,
        width: A4_WIDTH_PX,
        height: A4_HEIGHT_PX,
      });

      canvas.toBlob((blob) => {
        if (blob) {
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `page-${i + 1}.png`;
          a.click();
          URL.revokeObjectURL(url);
        }
      });
    }
  };

  const getColumnStyle = (colIndex: number) => {
    const marginTopPx = marginTop * MM_TO_PX;
    const marginRightPx = marginRight * MM_TO_PX;
    const marginBottomPx = marginBottom * MM_TO_PX;
    const marginLeftPx = marginLeft * MM_TO_PX;
    const columnGapPx = columnGap * MM_TO_PX;

    const contentWidth = A4_WIDTH_PX - marginLeftPx - marginRightPx;
    const contentHeight = A4_HEIGHT_PX - marginTopPx - marginBottomPx;

    let columnWidth: number;
    if (widthMode === 'equal') {
      const totalGaps = (numColumns - 1) * columnGapPx;
      const availableWidth = contentWidth - totalGaps;
      columnWidth = availableWidth / numColumns;
    } else {
      const totalCustomWidth = customWidths.slice(0, numColumns).reduce((a, b) => a + b, 0);
      const totalGaps = (numColumns - 1) * columnGapPx;
      const availableWidth = contentWidth - totalGaps;
      columnWidth = (customWidths[colIndex] / totalCustomWidth) * availableWidth;
    }

    return {
      width: `${columnWidth}px`,
      height: `${contentHeight}px`,
      fontFamily,
      fontSize: `${fontSize}px`,
      lineHeight: `${lineSpacing}`,
      paddingTop: `${marginTopPx}px`,
      paddingRight: colIndex < numColumns - 1 ? `${columnGapPx / 2}px` : `${marginRightPx}px`,
      paddingBottom: `${marginBottomPx}px`,
      paddingLeft: colIndex === 0 ? `${marginLeftPx}px` : `${columnGapPx / 2}px`,
    };
  };

  return (
    <div className="container">
      <header className="header">
        <h1>Multi-Column A4 Text Layout Maker</h1>
        <p>Create professional multi-column layouts with PDF and image export</p>
      </header>

      <div className="main-content">
        <div className="controls-panel">
          <div className="control-group">
            <label htmlFor="text">Input Text</label>
            <textarea
              id="text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Paste your text here... (supports Unicode including Malayalam)"
            />
            <small>{text.split(/\s+/).filter(w => w.length > 0).length} words</small>
          </div>

          <div className="control-group">
            <label htmlFor="numColumns">Number of Columns</label>
            <input
              id="numColumns"
              type="number"
              min="1"
              max="12"
              value={numColumns}
              onChange={(e) => setNumColumns(Number(e.target.value))}
            />
            <small>1-12 columns</small>
          </div>

          <div className="control-group">
            <label htmlFor="fontFamily">Font Family</label>
            <select
              id="fontFamily"
              value={fontFamily}
              onChange={(e) => setFontFamily(e.target.value)}
            >
              <option value="Arial">Arial</option>
              <option value="Times New Roman">Times New Roman</option>
              <option value="Georgia">Georgia</option>
              <option value="Courier New">Courier New</option>
              <option value="Verdana">Verdana</option>
              <option value="Helvetica">Helvetica</option>
              <option value="Tahoma">Tahoma</option>
              <option value="Trebuchet MS">Trebuchet MS</option>
            </select>
          </div>

          <div className="control-group">
            <label htmlFor="fontSize">Font Size (px)</label>
            <input
              id="fontSize"
              type="number"
              min="8"
              max="72"
              value={fontSize}
              onChange={(e) => setFontSize(Number(e.target.value))}
            />
          </div>

          <div className="control-group">
            <label htmlFor="lineSpacing">Line Spacing</label>
            <input
              id="lineSpacing"
              type="number"
              min="1"
              max="3"
              step="0.1"
              value={lineSpacing}
              onChange={(e) => setLineSpacing(Number(e.target.value))}
            />
          </div>

          <div className="control-group">
            <label>Page Margins (mm)</label>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
              <div>
                <small>Top</small>
                <input
                  type="number"
                  min="0"
                  max="50"
                  value={marginTop}
                  onChange={(e) => setMarginTop(Number(e.target.value))}
                />
              </div>
              <div>
                <small>Right</small>
                <input
                  type="number"
                  min="0"
                  max="50"
                  value={marginRight}
                  onChange={(e) => setMarginRight(Number(e.target.value))}
                />
              </div>
              <div>
                <small>Bottom</small>
                <input
                  type="number"
                  min="0"
                  max="50"
                  value={marginBottom}
                  onChange={(e) => setMarginBottom(Number(e.target.value))}
                />
              </div>
              <div>
                <small>Left</small>
                <input
                  type="number"
                  min="0"
                  max="50"
                  value={marginLeft}
                  onChange={(e) => setMarginLeft(Number(e.target.value))}
                />
              </div>
            </div>
          </div>

          <div className="control-group">
            <label htmlFor="columnGap">Column Gap (mm)</label>
            <input
              id="columnGap"
              type="number"
              min="0"
              max="20"
              value={columnGap}
              onChange={(e) => setColumnGap(Number(e.target.value))}
            />
          </div>

          <div className="control-group">
            <label>Column Width Mode</label>
            <div className="width-mode">
              <label>
                <input
                  type="radio"
                  checked={widthMode === 'equal'}
                  onChange={() => setWidthMode('equal')}
                />
                Equal Width
              </label>
              <label>
                <input
                  type="radio"
                  checked={widthMode === 'custom'}
                  onChange={() => setWidthMode('custom')}
                />
                Custom Width
              </label>
            </div>

            {widthMode === 'custom' && (
              <div className="column-width-inputs">
                {Array.from({ length: numColumns }).map((_, i) => (
                  <div key={i} className="column-width-input">
                    <label>Column {i + 1}:</label>
                    <input
                      type="number"
                      min="10"
                      max="500"
                      value={customWidths[i]}
                      onChange={(e) => {
                        const newWidths = [...customWidths];
                        newWidths[i] = Number(e.target.value);
                        setCustomWidths(newWidths);
                      }}
                    />
                  </div>
                ))}
                <small>Values are relative proportions</small>
              </div>
            )}
          </div>

          <div className="button-group">
            <button className="btn-primary" onClick={exportAsPDF} disabled={pages.length === 0}>
              Export PDF
            </button>
            <button className="btn-secondary" onClick={exportAsImage} disabled={pages.length === 0}>
              Export Images
            </button>
          </div>

          {pages.length > 0 && (
            <div style={{ marginTop: '20px', textAlign: 'center', color: '#666' }}>
              <strong>{pages.length}</strong> page{pages.length !== 1 ? 's' : ''} generated
            </div>
          )}
        </div>

        <div className="preview-panel">
          <div className="pages-container" ref={pagesContainerRef}>
            {pages.map((page, pageIndex) => (
              <div key={pageIndex} className="a4-page">
                <div className="page-content">
                  {page.columns.map((columnText, colIndex) => (
                    <div
                      key={colIndex}
                      className="column"
                      style={getColumnStyle(colIndex)}
                    >
                      {columnText.join(' ')}
                    </div>
                  ))}
                </div>
                <div className="page-number">Page {pageIndex + 1}</div>
              </div>
            ))}

            {pages.length === 0 && text.trim() === '' && (
              <div style={{
                textAlign: 'center',
                color: '#999',
                padding: '60px 20px',
                fontSize: '18px'
              }}>
                Enter text in the left panel to see the preview
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
