import {
  Copy,
  Crosshair,
  ImagePlus,
  Layers,
  Maximize2,
  Move,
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
  fitMode: FitMode
  id: string
  name: string
  opacity: number
  offsetX: number
  offsetY: number
  scale: number
  url: string
}

type Orientation = 'portrait' | 'landscape'
type FitMode = 'cover' | 'contain'
type CardUpdate = Partial<
  Pick<CardImage, 'fitMode' | 'offsetX' | 'offsetY' | 'opacity' | 'scale'>
>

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
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null)
  const cardsRef = useRef<CardImage[]>([])

  const page = A4[orientation]
  const columns = Math.max(1, Math.floor(page.width / cardSizeMm))
  const rows = Math.max(1, Math.floor(page.height / cardSizeMm))
  const cardsPerPage = columns * rows
  const selectedCard = useMemo(
    () => cards.find((card) => card.id === selectedCardId) ?? null,
    [cards, selectedCardId],
  )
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

    const newCards = imageFiles.map((file) => ({
      fitMode,
      id: `${file.name}-${file.lastModified}-${crypto.randomUUID()}`,
      name: file.name,
      offsetX: 0,
      offsetY: 0,
      opacity: transparentAdd ? imageOpacity / 100 : 1,
      scale: 100,
      url: URL.createObjectURL(file),
    }))

    setCards((current) => [...current, ...newCards])
    setSelectedCardId(newCards[0]?.id ?? null)
  }

  const updateCard = (id: string, updates: CardUpdate) => {
    setCards((current) =>
      current.map((card) =>
        card.id === id
          ? {
              ...card,
              ...updates,
            }
          : card,
      ),
    )
  }

  const resetCardCrop = (id: string) => {
    updateCard(id, {
      fitMode,
      offsetX: 0,
      offsetY: 0,
      scale: 100,
    })
  }

  const setAllCardsFitMode = (nextFitMode: FitMode) => {
    setFitMode(nextFitMode)
    setCards((current) =>
      current.map((card) => ({
        ...card,
        fitMode: nextFitMode,
      })),
    )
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

    if (selectedCardId === id) {
      setSelectedCardId(null)
    }
  }

  const duplicateCard = (card: CardImage) => {
    const duplicateId = `${card.id}-copy-${crypto.randomUUID()}`

    setCards((current) => [
      ...current,
      {
        ...card,
        id: duplicateId,
        name: `${card.name} copy`,
      },
    ])
    setSelectedCardId(duplicateId)
  }

  const clearCards = () => {
    setCards((current) => {
      const urls = new Set(current.map((card) => card.url))
      urls.forEach((url) => URL.revokeObjectURL(url))
      return []
    })
    setSelectedCardId(null)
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
                onSelectCard={setSelectedCardId}
                pageNumber={index + 1}
                pageSize={page}
                selectedCardId={selectedCardId}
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
                  onClick={() => setAllCardsFitMode('cover')}
                >
                  トリミング
                </button>
                <button
                  type="button"
                  className={fitMode === 'contain' ? 'selected' : ''}
                  onClick={() => setAllCardsFitMode('contain')}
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

          <section className="panelSection selectedEditor">
            <div className="sectionTitle">
              <Crosshair size={18} aria-hidden="true" />
              <h2>選択画像の調整</h2>
            </div>

            {selectedCard ? (
              <>
                <div className="selectedCardSummary">
                  <img src={selectedCard.url} alt="" />
                  <div>
                    <strong>{selectedCard.name}</strong>
                    <span>
                      拡大 {selectedCard.scale}% / 位置 {selectedCard.offsetX},{' '}
                      {selectedCard.offsetY}
                    </span>
                  </div>
                </div>

                <div className="controlGroup">
                  <span>トリミング</span>
                  <div className="segmented">
                    <button
                      type="button"
                      className={selectedCard.fitMode === 'cover' ? 'selected' : ''}
                      onClick={() =>
                        updateCard(selectedCard.id, { fitMode: 'cover' })
                      }
                    >
                      トリミング
                    </button>
                    <button
                      type="button"
                      className={
                        selectedCard.fitMode === 'contain' ? 'selected' : ''
                      }
                      onClick={() =>
                        updateCard(selectedCard.id, { fitMode: 'contain' })
                      }
                    >
                      全体
                    </button>
                  </div>
                </div>

                <label className="controlGroup">
                  <span>
                    <Maximize2 size={14} aria-hidden="true" />
                    画像サイズ
                  </span>
                  <div className="numberControl">
                    <input
                      type="range"
                      min="50"
                      max="250"
                      value={selectedCard.scale}
                      onChange={(event) =>
                        updateCard(selectedCard.id, {
                          scale: clamp(Number(event.target.value), 50, 250),
                        })
                      }
                    />
                    <input
                      type="number"
                      min="50"
                      max="250"
                      value={selectedCard.scale}
                      onChange={(event) =>
                        updateCard(selectedCard.id, {
                          scale: clamp(Number(event.target.value), 50, 250),
                        })
                      }
                    />
                    <small>%</small>
                  </div>
                </label>

                <label className="controlGroup">
                  <span>
                    <Move size={14} aria-hidden="true" />
                    左右位置
                  </span>
                  <div className="numberControl signedControl">
                    <input
                      type="range"
                      min="-100"
                      max="100"
                      value={selectedCard.offsetX}
                      onChange={(event) =>
                        updateCard(selectedCard.id, {
                          offsetX: clamp(Number(event.target.value), -100, 100),
                        })
                      }
                    />
                    <input
                      type="number"
                      min="-100"
                      max="100"
                      value={selectedCard.offsetX}
                      onChange={(event) =>
                        updateCard(selectedCard.id, {
                          offsetX: clamp(Number(event.target.value), -100, 100),
                        })
                      }
                    />
                    <small>%</small>
                  </div>
                </label>

                <label className="controlGroup">
                  <span>
                    <Move size={14} aria-hidden="true" />
                    上下位置
                  </span>
                  <div className="numberControl signedControl">
                    <input
                      type="range"
                      min="-100"
                      max="100"
                      value={selectedCard.offsetY}
                      onChange={(event) =>
                        updateCard(selectedCard.id, {
                          offsetY: clamp(Number(event.target.value), -100, 100),
                        })
                      }
                    />
                    <input
                      type="number"
                      min="-100"
                      max="100"
                      value={selectedCard.offsetY}
                      onChange={(event) =>
                        updateCard(selectedCard.id, {
                          offsetY: clamp(Number(event.target.value), -100, 100),
                        })
                      }
                    />
                    <small>%</small>
                  </div>
                </label>

                <label className="controlGroup">
                  <span>透明度</span>
                  <div className="numberControl">
                    <input
                      type="range"
                      min="10"
                      max="100"
                      value={Math.round(selectedCard.opacity * 100)}
                      onChange={(event) =>
                        updateCard(selectedCard.id, {
                          opacity: clamp(Number(event.target.value), 10, 100) / 100,
                        })
                      }
                    />
                    <input
                      type="number"
                      min="10"
                      max="100"
                      value={Math.round(selectedCard.opacity * 100)}
                      onChange={(event) =>
                        updateCard(selectedCard.id, {
                          opacity: clamp(Number(event.target.value), 10, 100) / 100,
                        })
                      }
                    />
                    <small>%</small>
                  </div>
                </label>

                <button
                  className="resetCropButton"
                  type="button"
                  onClick={() => resetCardCrop(selectedCard.id)}
                >
                  <RotateCcw size={16} aria-hidden="true" />
                  調整を戻す
                </button>
              </>
            ) : (
              <div className="emptyList compactEmpty">
                <Crosshair size={24} aria-hidden="true" />
                <span>カードを選択</span>
              </div>
            )}
          </section>

          <section className="panelSection imageListSection">
            <div className="listHeader">
              <h2>カード一覧</h2>
              <span>{cards.length}枚</span>
            </div>

            {cards.length ? (
              <div className="imageList">
                {cards.map((card, index) => (
                  <div
                    className={`imageRow ${
                      selectedCardId === card.id ? 'selected' : ''
                    }`}
                    key={card.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => setSelectedCardId(card.id)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault()
                        setSelectedCardId(card.id)
                      }
                    }}
                  >
                    <img src={card.url} alt="" />
                    <div>
                      <strong>{index + 1}</strong>
                      <span>{card.name}</span>
                    </div>
                    <button
                      type="button"
                      onClick={(event) => {
                        event.stopPropagation()
                        duplicateCard(card)
                      }}
                      title="複製"
                      aria-label={`${card.name}を複製`}
                    >
                      <Copy size={16} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={(event) => {
                        event.stopPropagation()
                        removeCard(card.id)
                      }}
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
  onSelectCard: (id: string) => void
  pageNumber: number
  pageSize: { width: number; height: number }
  selectedCardId: string | null
}

function PrintSheet({
  cards,
  cardSizeMm,
  columns,
  cutLines,
  onSelectCard,
  pageNumber,
  pageSize,
  selectedCardId,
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
            <button
              className={`printCard ${
                selectedCardId === card.id ? 'selected' : ''
              }`}
              key={card.id}
              type="button"
              onClick={() => onSelectCard(card.id)}
            >
              <img
                src={card.url}
                alt={card.name}
                style={{
                  objectFit: card.fitMode,
                  opacity: card.opacity,
                  transform: `translate(${card.offsetX}%, ${card.offsetY}%) scale(${card.scale / 100})`,
                }}
              />
            </button>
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
