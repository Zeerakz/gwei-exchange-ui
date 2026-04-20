"use client";

import React, { useState, useMemo, useEffect, useRef } from "react";
import { observer } from "mobx-react-lite";
import { Input } from "./ui/input";
import { Popover, PopoverTrigger, PopoverContent } from "./ui/popover";
import Link from "next/link";
import { useStore } from "@/stores/storeProvider";
import { Star, Search } from "lucide-react";
import { usePathname } from "next/navigation";
import useMediaQuery from "@/hooks/useMediaQuery";
import { Drawer, DrawerTrigger, DrawerContent, DrawerTitle } from "./ui/drawer";
import { VisuallyHidden } from "@radix-ui/react-visually-hidden";
import { ScrollArea } from "./ui/scroll-area";
import { getCoinIcon } from "@/utils/portfolioData";
import { safePrice, normalizeTokensMarketData } from "@/lib/api/normalizers";
import { useFavorites } from "@/hooks/api/useFavorites";
import { useTokensMarket, useTokenSearch } from "@/hooks/api/useMarketData";

type SearchType = "spot" | "lend" | "pool";

const getSearchType = (pathname: string): SearchType => {
    if (pathname.startsWith("/spot")) return "spot";
    if (pathname.startsWith("/lend")) return "lend";
    if (pathname.startsWith("/pool")) return "pool";
    return "spot";
};

const CoinSearch: React.FC = observer(() => {
    const { marketStore, lendingStore, poolStore, favoritesStore } = useStore();
    // Use React Query for favorites with optimistic updates
    const { toggleFavorite: toggleFavoriteQuery, isFavorite: isFavoriteQuery } = useFavorites();

    // ✅ Fetch spot market data using React Query (same as TokenMarquee)
    const { data: spotData } = useTokensMarket(
        { limit: 100 },
        {
            staleTime: 5 * 1000,
        }
    );

    // Normalize spot market data (top 100 — shown when query is empty)
    const spotMarketData = useMemo(() => {
        if (!spotData?.data?.tokens) return []
        return normalizeTokensMarketData(spotData.data.tokens, false)
    }, [spotData]);

    // Note: Data fetching is now handled by React Query in page components
    // marketStore only manages UI state (filters, search, etc.)
    const pathname = usePathname();
    const type = getSearchType(pathname);
    const [activeType, setActiveType] = useState<SearchType>(type);
    const inputRef = useRef<HTMLInputElement>(null);
    useEffect(() => {
        setActiveType(type);
    }, [type]);

    // Lending data strategy:
    // 1. Preload once in background (so data is ready when user clicks tab)
    // 2. Refresh when user switches to "lend" tab (get fresh data)
    const hasPreloadedLending = useRef(false);

    // Background preload (runs once after mount)
    useEffect(() => {
        if (!hasPreloadedLending.current && lendingStore.lendingData.length === 0 && !lendingStore.isLoading) {
            // Delay preload slightly to not compete with critical resources
            const timer = setTimeout(() => {
                lendingStore.fetchLendingData();
                hasPreloadedLending.current = true;
            }, 2000); // 2 second delay for background preload
            return () => clearTimeout(timer);
        }
    }, [lendingStore]);

    // Refresh when user actively switches to "lend" tab
    useEffect(() => {
        if (activeType === "lend" && hasPreloadedLending.current) {
            // User switched to lending tab - refresh data
            lendingStore.fetchLendingData();
        }
    }, [activeType, lendingStore]);
    const [query, setQuery] = useState("");

    // Server-side search for spot tokens — searches ALL 6000+ tokens in DB.
    // Client-side filter (spotMarketData) only covers top 100 by volume.
    // Isolated from WebSocket: uses different query key ['tokens','search',query].
    const isServerSearching = activeType === "spot" && query.trim().length >= 2
    const { data: serverSearchData, isLoading: isSearchLoading } = useTokenSearch(
        isServerSearching ? query : ''
    )
    const serverSearchTokens = useMemo(() => {
        if (!serverSearchData?.data?.tokens) return []
        return normalizeTokensMarketData(serverSearchData.data.tokens, false)
    }, [serverSearchData])

    // Generate unique key for list items (handles multiple tokens with same symbol)
    const getItemKey = (item: any, type: SearchType): string => {
        if (type === "pool") {
            return `pool-${item.pool}`;
        }
        // Use address or id for unique identification
        const uniqueId = item.address || item.id || item.symbol;
        return `${type}-${uniqueId}`;
    };

    // Toggle favorite for a specific coin with optimistic updates
    const handleToggleFavorite = (coinId: string, event: React.MouseEvent) => {
        event.preventDefault();
        event.stopPropagation();
        toggleFavoriteQuery(coinId); // ⚡ Instant update!
    };

    // Keyboard shortcut for search
    useEffect(() => {
        const handleKeyPress = (e: KeyboardEvent) => {
            // Check if "/" is pressed and no input is focused
            if (e.key === '/' && !['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement).tagName)) {
                e.preventDefault();
                inputRef.current?.focus();
                setIsOpen(true);
            }
            // Close on Escape
            if (e.key === 'Escape') {
                setIsOpen(false);
                inputRef.current?.blur();
            }
        };

        document.addEventListener('keydown', handleKeyPress);
        return () => document.removeEventListener('keydown', handleKeyPress);
    }, []);

    const suggestions: any[] = useMemo<any[]>(() => {
        const q = query.toLowerCase().trim();
        let filteredData: any[] = [];

        switch (activeType) {
            case "spot":
                if (isServerSearching) {
                    // Server-side: search ALL 6000+ tokens (Jupiter-style)
                    // Results already filtered by backend — no client-side filter needed
                    filteredData = serverSearchTokens
                } else {
                    // No query: show top 100 popular tokens (WebSocket-updated)
                    filteredData = spotMarketData
                }
                break;
            case "lend":
                filteredData = lendingStore.lendingData.filter(item =>
                    item.symbol.toLowerCase().includes(q) ||
                    item.name.toLowerCase().includes(q)
                );
                break;
            case "pool":
                filteredData = poolStore.pools.filter(item =>
                    item.pool.toLowerCase().includes(q)
                );
                break;
            default:
                return [];
        }

        // Filter by favorites if enabled
        if (favoritesStore.showFavoritesOnly) {
            filteredData = filteredData.filter(item => {
                const itemId = activeType === "pool" ? item.pool : item.symbol;
                return isFavoriteQuery(`${activeType}-${itemId}`);
            });
        }

        // Sort to show favorites first
        filteredData.sort((a, b) => {
            const aId = activeType === "pool" ? a.pool : a.symbol;
            const bId = activeType === "pool" ? b.pool : b.symbol;
            const aIsFavorite = isFavoriteQuery(`${activeType}-${aId}`);
            const bIsFavorite = isFavoriteQuery(`${activeType}-${bId}`);

            if (aIsFavorite && !bIsFavorite) return -1;
            if (!aIsFavorite && bIsFavorite) return 1;
            return 0;
        });

        return filteredData;
    }, [query, activeType, isServerSearching, serverSearchTokens, spotMarketData, lendingStore.lendingData, poolStore.pools, isFavoriteQuery, favoritesStore.showFavoritesOnly]);

    const [isOpen, setIsOpen] = useState(false)
    useEffect(() => {
        if (query.trim().length > 0) {
            setIsOpen(true);
        }
    }, [query]);
    useEffect(() => {
        if (isOpen) {
            inputRef.current?.focus();
        }
    }, [isOpen]);
    const basePath = activeType === "spot" ? "/spot" : activeType === "lend" ? "/lend-market" : "/pool";
    const isMobile = useMediaQuery("(max-width: 768px)");
    const suggestionContent = (
        <>
            <div className="flex justify-between mb-2">
                <div className="flex space-x-2">
                    {(["spot", "lend", "pool"] as SearchType[]).map(t => (
                        <button
                            key={t}
                            onClick={() => { setActiveType(t); inputRef.current?.focus(); }}
                            className={`px-3 py-1 rounded ${activeType === t ? "bg-primary text-background" : "bg-card3 text-gray-400"}`}
                        >
                            {t === "spot" ? "Spot" : t === "lend" ? "Lend" : "Pool"}
                        </button>
                    ))}
                </div>
                <button
                    onClick={() => favoritesStore.toggleShowFavoritesOnly()}
                    className={`px-2 py-0 rounded ${favoritesStore.showFavoritesOnly ? 'text-yellow-400' : 'text-gray-400'} hover:text-yellow-400`}
                >
                    <Star className={`w-4 h-4 ${favoritesStore.showFavoritesOnly ? 'fill-yellow-400' : ''}`} />
                </button>
            </div>
            {suggestions.length > 0 ? (
                suggestions.map(item => (
                    <Link
                        onClick={() => setIsOpen(false)}
                        key={getItemKey(item, activeType)}
                        href={activeType === "spot"
                            ? `/spot?address=${item.address || item.symbol}`
                            : `${basePath}/${activeType === "pool" ? item.pool : item.symbol}`}
                        className="flex items-center justify-between p-2 rounded hover:bg-gray-700"
                    >
                        <div className="flex items-center space-x-2">
                            <img 
                                src={("logo" in item && item.logo) || getCoinIcon(activeType === "pool" ? item.pool.split('/')[0] : item.symbol)} 
                                alt={activeType === "pool" ? item.pool : item.symbol} 
                                className="w-6 h-6 rounded-full"
                                onError={(e) => {
                                    const img = e.target as HTMLImageElement
                                    img.src = getCoinIcon(activeType === "pool" ? item.pool.split('/')[0] : item.symbol)
                                }}
                            />
                            <div>
                                <div className="text-sm font-medium">
                                    {activeType === "pool" ? item.pool : item.symbol}
                                </div>
                                <div className="text-xs text-gray-400">
                                    {activeType === "pool" ? "" : item.name}
                                </div>
                            </div>
                        </div>
                        <div className="text-sm flex items-center">
                            {activeType === "spot" && safePrice(item.price)}
                            {activeType === "lend" && item.supplyAPY}
                            {activeType === "pool" && item.apr}
                            <button
                                onClick={(e) => handleToggleFavorite(`${activeType}-${activeType === "pool" ? item.pool : item.symbol}`, e)}
                                className="ml-2"
                            >
                                <Star
                                    className={`w-4 h-4 ${isFavoriteQuery(`${activeType}-${activeType === "pool" ? item.pool : item.symbol}`) ? 'text-yellow-400 fill-yellow-400' : 'text-gray-400'} hover:text-yellow-400`}
                                />
                            </button>
                        </div>
                    </Link>
                ))
            ) : (
                <div className="p-2 text-center text-gray-500">
                    {isSearchLoading && isServerSearching ? 'Searching...' : 'Coin not found'}
                </div>
            )}
        </>
    );

    if (isMobile) {
    return (
        <Drawer open={isOpen} onOpenChange={setIsOpen}>
            <DrawerTrigger asChild>
                <div className="relative w-full max-w-full">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                        ref={inputRef}
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        className="pl-9 bg-card2 rounded-full"
                        placeholder={`Search ${activeType === "lend" ? "lending" : activeType} markets`}
                        type="text"
                    />
                </div>
            </DrawerTrigger>
            <DrawerContent className="rounded-0 mt-auto h-[100%] bg-card2">
                <VisuallyHidden>
                    <DrawerTitle>Search Markets</DrawerTitle>
                </VisuallyHidden>
                <div className="p-4">
                    <div className="relative w-full">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input
                            ref={inputRef}
                            value={query}
                            onChange={(e) => setQuery(e.target.value)}
                            className="pl-9 w-full max-w-full bg-card3 mb-4"
                            placeholder={`Search ${activeType === "lend" ? "lending" : activeType} markets`}
                            type="text"
                        />
                    </div>
                </div>
                <ScrollArea className="h-[calc(100vh-120px)] px-4 pb-4">
                    {suggestionContent}
                </ScrollArea>
            </DrawerContent>
        </Drawer>
    );
}

    return (
        <Popover open={isOpen} onOpenChange={setIsOpen}>
            <PopoverTrigger asChild>
                <div className="hidden lg:flex relative w-[300px] lg:w-[400px] max-w-sm">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                        ref={inputRef}
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        className="pl-9 pr-12 bg-card2 rounded-full"
                        placeholder={`Search ${activeType === "lend" ? "lending" : activeType} markets`}
                        type="text"
                    />
                    <kbd className="absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none inline-flex h-5 select-none items-center gap-1 rounded border bg-muted px-1.5 font-mono text-[10px] font-medium text-muted-foreground opacity-100">
                        /
                    </kbd>
                </div>
            </PopoverTrigger>

            <PopoverContent
                side="bottom"
                align="center"
                sideOffset={4}
                onOpenAutoFocus={(e) => {
                    e.preventDefault();
                }}
                className="w-[300px] lg:w-[400px] max-w-sm bg-card2 p-0"
            >
                <div className="p-2">
                    <div className="flex justify-between mb-2">
                        <div className="flex space-x-2">
                            {(["spot", "lend", "pool"] as SearchType[]).map(t => (
                                <button
                                    key={t}
                                    onClick={() => { setActiveType(t); inputRef.current?.focus(); }}
                                    className={`px-3 py-1 rounded ${activeType === t ? "bg-primary text-background" : "bg-card3 text-gray-400"}`}
                                >
                                    {t === "spot" ? "Spot" : t === "lend" ? "Lend" : "Pool"}
                                </button>
                            ))}

                        </div>
                        <button
                            onClick={() => favoritesStore.toggleShowFavoritesOnly()}
                            className={`px-2 py-0 rounded ${favoritesStore.showFavoritesOnly ? 'text-yellow-400' : 'text-gray-400'} hover:text-yellow-400`}
                        >
                            <Star className={`w-4 h-4 ${favoritesStore.showFavoritesOnly ? 'fill-yellow-400' : ''}`} />
                        </button>
                    </div>
                </div>
                <ScrollArea className="h-[300px] px-2 pb-2">
                    {suggestions.length > 0 ? (
                        suggestions.map(item => (
                        <Link onClick={() => setIsOpen(false)}
                            key={getItemKey(item, activeType)}
                            href={activeType === "spot"
                                ? `/spot?address=${item.address || item.symbol}`
                                : `${basePath}/${activeType === "pool" ? item.pool : item.symbol}`}
                            className="flex items-center justify-between p-2 rounded hover:bg-gray-700"
                        >
                            <div className="flex items-center space-x-2">
                                <img 
                                    src={("logo" in item && item.logo) || getCoinIcon(activeType === "pool" ? item.pool.split('/')[0] : item.symbol)} 
                                    alt={activeType === "pool" ? item.pool : item.symbol} 
                                    className="w-6 h-6 rounded-full"
                                    onError={(e) => {
                                        const img = e.target as HTMLImageElement
                                        img.src = getCoinIcon(activeType === "pool" ? item.pool.split('/')[0] : item.symbol)
                                    }}
                                />
                                <div>
                                    <div className="text-sm font-medium">
                                        {activeType === "pool" ? item.pool : item.symbol}
                                    </div>
                                    <div className="text-xs text-gray-400">
                                        {activeType === "pool" ? "" : item.name}
                                    </div>
                                </div>
                            </div>
                            <div className="text-sm flex items-center">
                                {activeType === "spot" && safePrice(item.price)}
                                {activeType === "lend" && item.supplyAPY}
                                {activeType === "pool" && item.apr}
                                <button
                                    onClick={(e) => handleToggleFavorite(`${activeType}-${activeType === "pool" ? item.pool : item.symbol}`, e)}
                                    className="ml-2"
                                >
                                    <Star
                                        className={`w-4 h-4 ${isFavoriteQuery(`${activeType}-${activeType === "pool" ? item.pool : item.symbol}`) ? 'text-yellow-400 fill-yellow-400' : 'text-gray-400'} hover:text-yellow-400`}
                                    />
                                </button>
                            </div>
                        </Link>
                        ))
                    ) : (
                        <div className="p-2 text-center text-gray-500">
                            {isSearchLoading && isServerSearching ? 'Searching...' : 'Coin not found'}
                        </div>
                    )}
                </ScrollArea>
            </PopoverContent>
        </Popover>
    );
});

export default CoinSearch;
