'use client'

import { useState, useRef, useEffect, useCallback } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import { uploadAndTrainDocument, getDocuments, deleteDocuments } from '@/lib/ragKnowledgeBase'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Switch } from '@/components/ui/switch'
import { Label } from '@/components/ui/label'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import {
  Loader2,
  Send,
  Upload,
  Trash2,
  Search,
  ChevronDown,
  ChevronUp,
  AlertCircle,
  FileText,
  X,
  Info,
  Check,
} from 'lucide-react'

const AGENT_ID = '698b7647d67f55d81e5a59f1'
const RAG_ID = '698b7638bc05ca46d0932753'

const THEME_VARS = {
  '--background': '0 0% 99%',
  '--foreground': '30 5% 15%',
  '--card': '0 0% 100%',
  '--card-foreground': '30 5% 15%',
  '--popover': '0 0% 100%',
  '--popover-foreground': '30 5% 15%',
  '--primary': '40 30% 45%',
  '--primary-foreground': '0 0% 100%',
  '--secondary': '30 10% 95%',
  '--secondary-foreground': '30 5% 20%',
  '--accent': '40 40% 50%',
  '--accent-foreground': '0 0% 100%',
  '--muted': '30 8% 92%',
  '--muted-foreground': '30 5% 50%',
  '--destructive': '0 50% 45%',
  '--destructive-foreground': '0 0% 100%',
  '--border': '30 10% 88%',
  '--input': '30 8% 82%',
  '--ring': '40 30% 45%',
  '--radius': '0rem',
} as React.CSSProperties

interface Recommendation {
  name?: string
  description?: string
  key_features?: string[]
  price?: string
}

interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  recommendations?: Recommendation[]
  timestamp: string
}

const WELCOME_SUGGESTIONS = [
  "What laptop is best for students?",
  "I need a camera for professional photography",
  "Recommend me a budget-friendly smartphone",
  "What's the best headphone for music production?",
]

const QUICK_SUGGESTIONS = [
  "Compare these options",
  "Show me alternatives",
  "Tell me more about the first one",
  "What's the best value?",
]

const SAMPLE_MESSAGES: ChatMessage[] = [
  {
    id: 'sample-1',
    role: 'user',
    content: "I'm looking for a laptop suitable for video editing under $2000. I need good performance and a high-resolution display.",
    timestamp: '2:30 PM',
  },
  {
    id: 'sample-2',
    role: 'assistant',
    content: "Thank you for sharing your requirements! For video editing, you'll want a laptop with a powerful processor, ample RAM, a dedicated graphics card, and a high-resolution display. Here are some great options under $2000:",
    recommendations: [
      {
        name: 'Dell XPS 15 (2023)',
        description: 'A premium ultrabook with a stunning OLED 3.5K display, excellent for creative work.',
        key_features: ['15.6-inch 3.5K OLED', 'Intel Core i7-13700H', '16GB RAM', 'RTX 4050'],
        price: 'Around $1,900',
      },
      {
        name: 'Apple MacBook Pro 14-inch (M3)',
        description: "Apple's powerful M3 chip with a stunning mini-LED display for macOS workflows.",
        key_features: ['Liquid Retina XDR', 'Apple M3 chip', '16GB unified memory', 'Exceptional battery'],
        price: 'Starting at $1,799',
      },
      {
        name: 'ASUS ROG Zephyrus G14 (2023)',
        description: 'A lightweight yet powerful laptop ideal for both gaming and demanding creative tasks.',
        key_features: ['14-inch WQHD 165Hz', 'AMD Ryzen 9', '32GB RAM', 'RTX 4060'],
        price: 'About $1,950',
      },
    ],
    timestamp: '2:31 PM',
  },
]

function formatInlineText(text: string): React.ReactNode {
  const parts: React.ReactNode[] = []
  const regex = /(\*\*(.+?)\*\*|\*(.+?)\*|`(.+?)`)/g
  let lastIndex = 0
  let match: RegExpExecArray | null

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index))
    }
    if (match[2]) {
      parts.push(<strong key={match.index} className="font-medium">{match[2]}</strong>)
    } else if (match[3]) {
      parts.push(<em key={match.index} className="italic">{match[3]}</em>)
    } else if (match[4]) {
      parts.push(<code key={match.index} className="bg-muted px-1.5 py-0.5 text-xs font-mono">{match[4]}</code>)
    }
    lastIndex = match.index + match[0].length
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex))
  }

  return parts.length > 0 ? <>{parts}</> : text
}

function renderMarkdown(text: string) {
  if (!text) return null
  const lines = text.split('\n')
  const elements: React.ReactNode[] = []

  lines.forEach((line, i) => {
    const trimmed = line.trim()

    if (trimmed.startsWith('### ')) {
      elements.push(
        <h3 key={i} className="font-serif text-base font-normal tracking-wider mt-3 mb-1.5 text-foreground">
          {formatInlineText(trimmed.slice(4))}
        </h3>
      )
    } else if (trimmed.startsWith('## ')) {
      elements.push(
        <h2 key={i} className="font-serif text-lg font-normal tracking-wider mt-3 mb-1.5 text-foreground">
          {formatInlineText(trimmed.slice(3))}
        </h2>
      )
    } else if (trimmed.startsWith('# ')) {
      elements.push(
        <h1 key={i} className="font-serif text-xl font-normal tracking-wider mt-3 mb-1.5 text-foreground">
          {formatInlineText(trimmed.slice(2))}
        </h1>
      )
    } else if (/^\d+\.\s/.test(trimmed)) {
      const numberMatch = trimmed.match(/^(\d+)\.\s(.*)/)
      if (numberMatch) {
        elements.push(
          <div key={i} className="flex gap-2.5 mb-1 leading-relaxed">
            <span className="text-muted-foreground font-light min-w-[1.25rem] text-right">{numberMatch[1]}.</span>
            <span className="font-light">{formatInlineText(numberMatch[2])}</span>
          </div>
        )
      }
    } else if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
      elements.push(
        <div key={i} className="flex gap-2.5 mb-1 leading-relaxed ml-1">
          <span className="mt-2.5 w-1 h-1 bg-muted-foreground/40 flex-shrink-0" />
          <span className="font-light">{formatInlineText(trimmed.slice(2))}</span>
        </div>
      )
    } else if (trimmed === '') {
      elements.push(<div key={i} className="h-1.5" />)
    } else {
      elements.push(
        <p key={i} className="font-light leading-relaxed mb-1">
          {formatInlineText(trimmed)}
        </p>
      )
    }
  })

  return <>{elements}</>
}

function ProductCard({ product }: { product: Recommendation }) {
  return (
    <Card className="border border-border bg-card transition-all duration-300 hover:shadow-md hover:border-primary/40">
      <CardContent className="p-5">
        <div className="flex items-start justify-between mb-3 gap-3">
          <h4 className="font-serif text-base tracking-wider text-card-foreground font-normal leading-snug">
            {product?.name ?? 'Untitled Product'}
          </h4>
          {product?.price && (
            <span className="text-sm font-light tracking-wide text-accent whitespace-nowrap flex-shrink-0">
              {product.price}
            </span>
          )}
        </div>
        <p className="text-sm font-light leading-relaxed text-muted-foreground mb-3">
          {product?.description ?? ''}
        </p>
        {Array.isArray(product?.key_features) && product.key_features.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {product.key_features.map((feature, idx) => (
              <Badge
                key={idx}
                variant="secondary"
                className="text-[11px] font-light tracking-wide px-2.5 py-0.5 bg-secondary text-secondary-foreground border-0"
              >
                {feature}
              </Badge>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  )
}

function TypingIndicator() {
  return (
    <div className="flex items-center gap-1.5 px-4 py-3">
      <div className="w-1.5 h-1.5 bg-muted-foreground/40 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
      <div className="w-1.5 h-1.5 bg-muted-foreground/40 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
      <div className="w-1.5 h-1.5 bg-muted-foreground/40 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
    </div>
  )
}

function KnowledgeBasePanel({
  isOpen,
  onClose,
}: {
  isOpen: boolean
  onClose: () => void
}) {
  const [documents, setDocuments] = useState<Array<{ fileName: string; status?: string }>>([])
  const [loading, setLoading] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [uploadStatus, setUploadStatus] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const fetchDocs = useCallback(async () => {
    setLoading(true)
    setError(null)
    const result = await getDocuments(RAG_ID)
    if (result.success && Array.isArray(result?.documents)) {
      setDocuments(result.documents)
    } else {
      setError(result?.error ?? 'Failed to fetch documents')
    }
    setLoading(false)
  }, [])

  useEffect(() => {
    if (isOpen) {
      fetchDocs()
    }
  }, [isOpen, fetchDocs])

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    setUploading(true)
    setUploadStatus(null)
    setError(null)

    const result = await uploadAndTrainDocument(RAG_ID, file)
    if (result.success) {
      setUploadStatus(`"${file.name}" uploaded successfully`)
      await fetchDocs()
    } else {
      setError(result?.error ?? 'Upload failed')
    }
    setUploading(false)
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const handleDelete = async (fileName: string) => {
    setLoading(true)
    setError(null)
    const result = await deleteDocuments(RAG_ID, [fileName])
    if (result.success) {
      setDocuments((prev) => prev.filter((d) => d.fileName !== fileName))
    } else {
      setError(result?.error ?? 'Delete failed')
    }
    setLoading(false)
  }

  if (!isOpen) return null

  return (
    <div className="absolute top-full right-0 mt-2 w-80 z-50">
      <Card className="border border-border bg-card shadow-lg">
        <CardHeader className="pb-3 pt-4 px-4">
          <div className="flex items-center justify-between">
            <CardTitle className="font-serif text-sm tracking-widest uppercase font-normal">Knowledge Base</CardTitle>
            <button onClick={onClose} className="text-muted-foreground hover:text-foreground transition-colors">
              <X className="w-4 h-4" />
            </button>
          </div>
        </CardHeader>
        <CardContent className="px-4 pb-4 space-y-3">
          <div
            className="border border-dashed border-border p-4 text-center cursor-pointer hover:border-primary/50 transition-colors"
            onClick={() => fileInputRef.current?.click()}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.docx,.txt"
              onChange={handleUpload}
              className="hidden"
            />
            {uploading ? (
              <div className="flex items-center justify-center gap-2 text-muted-foreground">
                <Loader2 className="w-4 h-4 animate-spin" />
                <span className="text-xs tracking-wider font-light">Uploading...</span>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-1.5">
                <Upload className="w-5 h-5 text-muted-foreground" />
                <span className="text-xs tracking-wider font-light text-muted-foreground">
                  Upload PDF, DOCX, or TXT
                </span>
              </div>
            )}
          </div>

          {uploadStatus && (
            <div className="flex items-center gap-2 text-xs text-accent">
              <Check className="w-3.5 h-3.5 flex-shrink-0" />
              <span className="font-light">{uploadStatus}</span>
            </div>
          )}

          {error && (
            <div className="flex items-center gap-2 text-xs text-destructive">
              <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
              <span className="font-light">{error}</span>
            </div>
          )}

          <Separator />

          <div className="space-y-1">
            <p className="text-[10px] tracking-[0.15em] uppercase text-muted-foreground font-light mb-2">Documents</p>
            {loading ? (
              <div className="flex items-center justify-center py-4">
                <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />
              </div>
            ) : documents.length === 0 ? (
              <p className="text-xs text-muted-foreground font-light py-3 text-center">No documents uploaded yet</p>
            ) : (
              <div className="max-h-40 overflow-y-auto space-y-0.5">
                {documents.map((doc, idx) => (
                  <div key={idx} className="flex items-center justify-between py-1.5 group px-1">
                    <div className="flex items-center gap-2 min-w-0">
                      <FileText className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0" />
                      <span className="text-xs font-light truncate">{doc.fileName}</span>
                    </div>
                    <button
                      onClick={() => handleDelete(doc.fileName)}
                      className="opacity-0 group-hover:opacity-100 transition-opacity text-muted-foreground hover:text-destructive flex-shrink-0 ml-2"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

export default function Home() {
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [inputValue, setInputValue] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [sampleData, setSampleData] = useState(false)
  const [showKB, setShowKB] = useState(false)
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [clientSessionId, setClientSessionId] = useState('')

  const messagesEndRef = useRef<HTMLDivElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    setClientSessionId(crypto.randomUUID())
  }, [])

  const displayMessages = sampleData && messages.length === 0 ? SAMPLE_MESSAGES : messages

  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [])

  useEffect(() => {
    scrollToBottom()
  }, [displayMessages, isLoading, scrollToBottom])

  const handleSend = async (messageText?: string) => {
    const text = messageText ?? inputValue.trim()
    if (!text || isLoading) return

    setErrorMsg(null)

    if (sampleData && messages.length === 0) {
      setSampleData(false)
    }

    const userMessage: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: text,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    }

    setMessages((prev) => [...prev, userMessage])
    setInputValue('')
    setIsLoading(true)
    setActiveAgentId(AGENT_ID)

    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto'
    }

    try {
      const result = await callAIAgent(text, AGENT_ID, {
        session_id: clientSessionId,
      })

      if (result.success) {
        const agentResult = result?.response?.result
        const messageContent = agentResult?.data?.message ?? agentResult?.message ?? agentResult?.summary ?? ''
        const recommendations = Array.isArray(agentResult?.data?.recommendations)
          ? agentResult.data.recommendations
          : []

        const assistantMessage: ChatMessage = {
          id: `assistant-${Date.now()}`,
          role: 'assistant',
          content: messageContent,
          recommendations,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        }
        setMessages((prev) => [...prev, assistantMessage])
      } else {
        setErrorMsg(result?.error ?? 'Something went wrong. Please try again.')
      }
    } catch {
      setErrorMsg('Network error. Please check your connection and try again.')
    }

    setIsLoading(false)
    setActiveAgentId(null)
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  const handleTextareaChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setInputValue(e.target.value)
    const el = e.target
    el.style.height = 'auto'
    const maxHeight = 96
    el.style.height = `${Math.min(el.scrollHeight, maxHeight)}px`
  }

  const isWelcomeView = displayMessages.length === 0

  return (
    <div style={THEME_VARS} className="min-h-screen bg-background text-foreground flex flex-col h-screen overflow-hidden">
      {/* Header */}
      <header className="border-b border-border bg-card/80 backdrop-blur-sm flex-shrink-0 z-40">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 bg-primary flex items-center justify-center flex-shrink-0">
              <Search className="w-4 h-4 text-primary-foreground" />
            </div>
            <div>
              <h1 className="font-serif text-lg tracking-[0.15em] font-normal text-foreground leading-none">
                Product Advisor
              </h1>
              <p className="text-[10px] tracking-[0.2em] uppercase text-muted-foreground font-light mt-0.5">
                Intelligent Recommendations
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 sm:gap-4">
            <div className="flex items-center gap-2">
              <Label htmlFor="sample-toggle" className="text-[11px] tracking-wider font-light text-muted-foreground hidden sm:inline">
                Sample Data
              </Label>
              <Switch
                id="sample-toggle"
                checked={sampleData}
                onCheckedChange={setSampleData}
              />
            </div>

            <div className="relative">
              <Button
                variant="outline"
                size="sm"
                className="text-[11px] tracking-wider font-light h-8 px-3 border-border hover:bg-secondary"
                onClick={() => setShowKB(!showKB)}
              >
                <Upload className="w-3.5 h-3.5 mr-1.5" />
                <span className="hidden sm:inline">Catalog</span>
                {showKB ? <ChevronUp className="w-3 h-3 ml-1" /> : <ChevronDown className="w-3 h-3 ml-1" />}
              </Button>
              <KnowledgeBasePanel isOpen={showKB} onClose={() => setShowKB(false)} />
            </div>
          </div>
        </div>
      </header>

      {/* Main Chat Area */}
      <main className="flex-1 flex flex-col max-w-3xl w-full mx-auto overflow-hidden">
        <div className="flex-1 overflow-y-auto px-4 sm:px-6">
          <div className="py-6 space-y-5">
            {isWelcomeView ? (
              <div className="flex flex-col items-center justify-center pt-12 sm:pt-20 text-center">
                <div className="w-16 h-16 bg-primary/10 border border-primary/20 flex items-center justify-center mb-6">
                  <Search className="w-7 h-7 text-primary" />
                </div>
                <h2 className="font-serif text-2xl sm:text-3xl tracking-[0.12em] font-normal text-foreground mb-3">
                  What are you looking for?
                </h2>
                <p className="text-sm font-light leading-relaxed text-muted-foreground max-w-md mb-10 tracking-wide">
                  Describe the product you need and receive personalized recommendations with detailed comparisons.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full max-w-lg">
                  {WELCOME_SUGGESTIONS.map((suggestion, idx) => (
                    <button
                      key={idx}
                      onClick={() => handleSend(suggestion)}
                      className="text-left p-4 border border-border bg-card hover:border-primary/40 hover:shadow-sm transition-all duration-300 group"
                    >
                      <span className="text-sm font-light tracking-wide text-foreground group-hover:text-primary transition-colors leading-relaxed">
                        {suggestion}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <>
                {displayMessages.map((msg) => (
                  <div key={msg.id} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                    <div className={`max-w-[90%] sm:max-w-[80%] ${msg.role === 'user' ? '' : ''}`}>
                      {msg.role === 'user' ? (
                        <div className="bg-primary text-primary-foreground px-5 py-3.5">
                          <p className="text-sm font-light leading-relaxed tracking-wide">{msg.content}</p>
                          <p className="text-[10px] mt-2 opacity-60 text-right tracking-wider">{msg.timestamp}</p>
                        </div>
                      ) : (
                        <div className="space-y-3">
                          <div className="bg-card border border-border px-5 py-4">
                            <div className="text-sm text-card-foreground">
                              {renderMarkdown(msg.content)}
                            </div>
                            <p className="text-[10px] mt-3 text-muted-foreground tracking-wider">{msg.timestamp}</p>
                          </div>

                          {Array.isArray(msg?.recommendations) && msg.recommendations.length > 0 && (
                            <div className="space-y-2.5 sm:pl-2">
                              {msg.recommendations.map((rec, idx) => (
                                <ProductCard key={idx} product={rec} />
                              ))}
                            </div>
                          )}

                          <div className="flex flex-wrap gap-2 sm:pl-2">
                            {QUICK_SUGGESTIONS.map((suggestion, idx) => (
                              <button
                                key={idx}
                                onClick={() => handleSend(suggestion)}
                                disabled={isLoading}
                                className="text-[11px] font-light tracking-wider px-3 py-1.5 border border-border bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground transition-all duration-200 disabled:opacity-40"
                              >
                                {suggestion}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                ))}

                {isLoading && (
                  <div className="flex justify-start">
                    <div className="bg-card border border-border">
                      <TypingIndicator />
                    </div>
                  </div>
                )}

                {errorMsg && (
                  <div className="flex justify-center">
                    <div className="flex items-center gap-2 text-sm text-destructive bg-destructive/5 border border-destructive/20 px-4 py-2.5">
                      <AlertCircle className="w-4 h-4 flex-shrink-0" />
                      <span className="font-light tracking-wide">{errorMsg}</span>
                    </div>
                  </div>
                )}
              </>
            )}

            <div ref={messagesEndRef} />
          </div>
        </div>

        {/* Input Bar */}
        <div className="border-t border-border bg-card/80 backdrop-blur-sm px-4 sm:px-6 py-4 flex-shrink-0">
          <div className="flex items-end gap-3">
            <div className="flex-1 relative">
              <textarea
                ref={textareaRef}
                value={inputValue}
                onChange={handleTextareaChange}
                onKeyDown={handleKeyDown}
                placeholder="Describe what you're looking for..."
                rows={1}
                className="w-full bg-background border border-border focus:border-primary focus:ring-1 focus:ring-ring px-4 py-3 text-sm font-light tracking-wide text-foreground placeholder:text-muted-foreground resize-none outline-none transition-colors"
                disabled={isLoading}
              />
            </div>
            <Button
              onClick={() => handleSend()}
              disabled={!inputValue.trim() || isLoading}
              className="h-[46px] w-[46px] p-0 bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-30 transition-all duration-200 flex-shrink-0"
            >
              {isLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Send className="w-4 h-4" />
              )}
            </Button>
          </div>
        </div>
      </main>

      {/* Agent Info Footer */}
      <footer className="border-t border-border bg-card/50 flex-shrink-0">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 py-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className={`w-1.5 h-1.5 rounded-full transition-colors ${activeAgentId ? 'bg-accent animate-pulse' : 'bg-muted-foreground/30'}`} />
              <span className="text-[10px] tracking-[0.15em] uppercase text-muted-foreground font-light">
                Product Recommendation Agent
              </span>
              {activeAgentId && (
                <span className="text-[10px] tracking-wider text-accent font-light">
                  — processing
                </span>
              )}
            </div>
            <div className="flex items-center gap-1.5 text-[10px] tracking-wider text-muted-foreground/40 font-light">
              <Info className="w-3 h-3" />
              <span>Powered by AI</span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  )
}
