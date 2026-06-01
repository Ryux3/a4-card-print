import {
  Copy,
  ImagePlus,
  Layers,
  Printer,
  RotateCcw,
  Trash2,
  Upload,
} from 'lucide-react'
import {
  type CSSProperties,
  type ChangeEvent,
  type DragEvent,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import './App.css'

type CardImage = {
  id: string
  name: string
  opacity: number
  url: string
}

type Orientation = 'portrait' | 'landscape'
type FitMode = 'cover' | 'contain'

const A4 = {
  portrait: { width: 210, height: 297 },
  landscape: { width: 297, height: 210 },
}

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value))

const chunk = <T,>(items: T[], size: number) => {
  const chunks: T[][] = []
  for (let index = 0; index < items.length; index += size) {
    chunks.push(items.slice(index, index + size))
  }
  return chunks
}

function App() {
  const [cards, setCards] = useState<CardImage[]>([])
  const [cardSizeMm, setCardSizeMm] = useState(42)
  const [orientation, setOrientation] = useState<Orientation>('portrait')
  const [fitMode, setFitMode] = useState<FitMode>('cover')
  const [cutLines, setCutLines] = useState(true)
  const [transparentAdd, setTransparentAdd] = useState(false)
  const [imageOpacity, setImageOpacity] = useState(55)
  const cardsRef = useRef<CardImage[]>([])

  const page = A4[orientation]
  const columns = Math.max(1, Math.floor(page.width / cardSizeMm))
  const rows = Math.max(1, Math.floor(page.height / cardSizeMm))
  const cardsPerPage = columns * rows
  const pages = useMemo(
    () => (cards.length ? chunk(cards, cardsPerPage) : [[]]),
    [cards, cardsPerPage],
  )

  useEffect(() => {
    const styleId = 'dynamic-print-page-size'
    const existing = document.getElementById(styleId)
    const style = existing ?? document.createElement('style')
    style.id = styleId
    style.textContent = `@page { size: A4 ${orientation}; margin: 0; }`

    if (!existing) {
      document.head.appendChild(style)
    }
  }, [orientation])

  useEffect(() => {
    cardsRef.current = cards
  }, [cards])

  useEffect(() => {
    return () => {
      const urls = new Set(cardsRef.current.map((card) => card.url))
      urls.forEach((url) => URL.revokeObjectURL(url))
    }
  }, [])

  const addFiles = (fileList: FileList | File[]) => {
    const imageFiles = Array.from(fileList).filter((file) =>
      file.type.startsWith('image/'),
    )

    if (!imageFiles.length) {
      return
    }

    setCards((current) => [
      ...current,
      ...imageFiles.map((file) => ({
        id: `${file.name}-${file.lastModified}-${crypto.randomUUID()}`,
        name: file.name,
        opacity: transparentAdd ? imageOpacity / 100 : 1,
        url: URL.createObjectURL(file),
      })),
    ])
  }

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    if (event.target.files) {
      addFiles(event.target.files)
      event.target.value = ''
    }
  }

  const handleDrop = (event: DragEvent<HTMLElement>) => {
    event.preventDefault()
    addFiles(event.dataTransfer.files)
  }

  const removeCard = (id: string) => {
    setCards((current) => {
      const target = current.find((card) => card.id === id)
      const remaining = current.filter((card) => card.id !== id)
      if (target && !remaining.some((card) => card.url === target.url)) {
        URL.revokeObjectURL(target.url)
      }
      return remaining
    })
  }

  const duplicateCard = (card: CardImage) => {
    setCards((current) => [
      ...current,
      {
        ...card,
        id: `${card.id}-copy-${crypto.randomUUID()}`,
        name: `${card.name} copy`,
      },
    ])
  }

  const clearCards = () => {
    setCards((current) => {
      const urls = new Set(current.map((card) => card.url))
      urls.forEach((url) => URL.revokeObjectURL(url))
      return []
    })
  }

  const updateCardSize = (value: number) => {
    setCardSizeMm(clamp(Number.isFinite(value) ? value : 42, 20, 100))
  }

  const updateImageOpacity = (value: number) => {
    setImageOpacity(clamp(Number.isFinite(value) ? value : 55, 10, 100))
  }

  const print = () => {
    window.print()
  }

  return (
    <main className="app">
      <header className="topbar">
        <div>
          <h1>A4カード印刷</h1>
          <p>
            {cards.length}枚 / 1ページ {cardsPerPage}枚 / {pages.length}ページ
          </p>
        </div>
        <div className="topbarActions">
          <label className="iconButton primary" title="画像を追加">
            <Upload size={18} aria-hidden="true" />
            <span>画像を追加</span>
            <input
              type="file"
              accept="image/*"
              multiple
              onChange={handleFileChange}
            />
          </label>
          <button
            className="iconButton printButton"
            type="button"
            onClick={print}
            disabled={!cards.length}
            title="印刷"
          >
            <Printer size={18} aria-hidden="true" />
            <span>印刷</span>
          </button>
        </div>
      </header>

      <section
        className="workspace"
        onDragOver={(event) => event.preventDefault()}
        onDrop={handleDrop}
      >
        <section className="previewPane" aria-label="A4プレビュー">
          <div className="previewMeta">
            <div>
              <span>ページ</span>
              <strong>{pages.length}</strong>
            </div>
            <div>
              <span>配置</span>
              <strong>
                {columns} x {rows}
              </strong>
            </div>
            <div>
              <span>カードサイズ</span>
              <strong>{cardSizeMm}mm</strong>
            </div>
          </div>

          <div className="pageScroller">
            {pages.map((pageCards, index) => (
              <PrintSheet
                key={index}
                cards={pageCards}
                cardSizeMm={cardSizeMm}
                columns={columns}
                cutLines={cutLines}
                fitMode={fitMode}
                pageNumber={index + 1}
                pageSize={page}
              />
            ))}
          </div>
        </section>

        <aside className="settingsPanel" aria-label="設定">
          <section className="panelSection uploadBlock">
            <div className="sectionTitle">
              <ImagePlus size={18} aria-hidden="true" />
              <h2>画像</h2>
            </div>
            <label className="dropTarget">
              <Upload size={22} aria-hidden="true" />
              <span>画像を追加</span>
              <input
                type="file"
                accept="image/*"
                multiple
                onChange={handleFileChange}
              />
            </label>
          </section>

          <section className="panelSection">
            <div className="sectionTitle">
              <Layers size={18} aria-hidden="true" />
              <h2>カード</h2>
            </div>

            <label className="controlGroup">
              <span>カードサイズ</span>
              <div className="numberControl">
                <input
                  type="range"
                  min="20"
                  max="100"
                  value={cardSizeMm}
                  onChange={(event) => updateCardSize(Number(event.target.value))}
                />
                <input
                  type="number"
                  min="20"
                  max="100"
                  value={cardSizeMm}
                  onChange={(event) => updateCardSize(Number(event.target.value))}
                />
                <small>mm</small>
              </div>
            </label>

            <div className="controlGroup">
              <span>配置</span>
              <div className="segmented">
                <button
                  type="button"
                  className={orientation === 'portrait' ? 'selected' : ''}
                  onClick={() => setOrientation('portrait')}
                >
                  縦
                </button>
                <button
                  type="button"
                  className={orientation === 'landscape' ? 'selected' : ''}
                  onClick={() => setOrientation('landscape')}
                >
                  横
                </button>
              </div>
            </div>

            <div className="controlGroup">
              <span>画像の収め方</span>
              <div className="segmented">
                <button
                  type="button"
                  className={fitMode === 'cover' ? 'selected' : ''}
                  onClick={() => setFitMode('cover')}
                >
                  トリミング
                </button>
                <button
                  type="button"
                  className={fitMode === 'contain' ? 'selected' : ''}
                  onClick={() => setFitMode('contain')}
                >
                  全体
                </button>
              </div>
            </div>

            <label className="toggleRow">
              <input
                type="checkbox"
                checked={cutLines}
                onChange={(event) => setCutLines(event.target.checked)}
              />
              <span>切り離し線</span>
            </label>

            <label className="toggleRow">
              <input
                type="checkbox"
                checked={transparentAdd}
                onChange={(event) => setTransparentAdd(event.target.checked)}
              />
              <span>透過して追加</span>
            </label>

            <label
              className={`controlGroup opacityControl ${
                transparentAdd ? '' : 'isDisabled'
              }`}
            >
              <span>透明度</span>
              <div className="numberControl">
                <input
                  type="range"
                  min="10"
                  max="100"
                  value={imageOpacity}
                  disabled={!transparentAdd}
                  onChange={(event) =>
                    updateImageOpacity(Number(event.target.value))
                  }
                />
                <input
                  type="number"
                  min="10"
                  max="100"
                  value={imageOpacity}
                  disabled={!transparentAdd}
                  onChange={(event) =>
                    updateImageOpacity(Number(event.target.value))
                  }
                />
                <small>%</small>
              </div>
            </label>
          </section>

          <section className="panelSection imageListSection">
            <div className="listHeader">
              <h2>カード一覧</h2>
              <span>{cards.length}枚</span>
            </div>

            {cards.length ? (
              <div className="imageList">
                {cards.map((card, index) => (
                  <div className="imageRow" key={card.id}>
                    <img src={card.url} alt="" />
                    <div>
                      <strong>{index + 1}</strong>
                      <span>{card.name}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => duplicateCard(card)}
                      title="複製"
                      aria-label={`${card.name}を複製`}
                    >
                      <Copy size={16} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeCard(card.id)}
                      title="削除"
                      aria-label={`${card.name}を削除`}
                    >
                      <Trash2 size={16} aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <div className="emptyList">
                <ImagePlus size={24} aria-hidden="true" />
                <span>画像なし</span>
              </div>
            )}
          </section>

          <div className="panelActions">
            <button type="button" onClick={clearCards} disabled={!cards.length}>
              <RotateCcw size={16} aria-hidden="true" />
              リセット
            </button>
          </div>
        </aside>
      </section>
    </main>
  )
}

type SheetProps = {
  cards: CardImage[]
  cardSizeMm: number
  columns: number
  cutLines: boolean
  fitMode: FitMode
  pageNumber: number
  pageSize: { width: number; height: number }
}

function PrintSheet({
  cards,
  cardSizeMm,
  columns,
  cutLines,
  fitMode,
  pageNumber,
  pageSize,
}: SheetProps) {
  const sheetStyle = {
    '--page-width': `${pageSize.width}mm`,
    '--page-height': `${pageSize.height}mm`,
    '--card-size': `${cardSizeMm}mm`,
    '--grid-size': `${cardSizeMm}mm`,
  } as CSSProperties

  return (
    <article className="sheetWrap" aria-label={`${pageNumber}ページ`}>
      <div
        className={`sheet ${cutLines ? 'withCutLines' : ''}`}
        style={sheetStyle}
      >
        <div
          className="cardGrid"
          style={{
            gridTemplateColumns: `repeat(${columns}, var(--card-size))`,
          }}
        >
          {cards.map((card) => (
            <div className="printCard" key={card.id}>
              <img
                src={card.url}
                alt={card.name}
                style={{ objectFit: fitMode, opacity: card.opacity }}
              />
            </div>
          ))}
        </div>
        {!cards.length && (
          <div className="emptySheet">
            <ImagePlus size={32} aria-hidden="true" />
            <span>画像を追加</span>
          </div>
        )}
      </div>
      <span className="sheetLabel">{pageNumber}</span>
    </article>
  )
}

export default App
