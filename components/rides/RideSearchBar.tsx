"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Search, MapPin, X, DollarSign } from "lucide-react";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { DatePicker } from "@/components/ui/DatePicker";
import { searchPlacesAction, type PlaceResult } from "@/lib/actions/maps";
import { parseMaxPrice, rideSearchHref, type RideSearchFilters } from "@/lib/ride-search";

export function RideSearchBar({ filters }: { filters: RideSearchFilters }) {
  const router = useRouter();
  const [query, setQuery] = useState(filters.destination ?? "");
  const [date, setDate] = useState(filters.date ?? "");
  const [price, setPrice] = useState(
    filters.maxPriceCents === undefined ? "" : (filters.maxPriceCents / 100).toFixed(2)
  );
  const [priceError, setPriceError] = useState("");
  const [sort, setSort] = useState(filters.lowestPriceFirst ? "price" : "time");
  const [suggestions, setSuggestions] = useState<PlaceResult[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // Close dropdown on outside click
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, []);

  const handleSearch = useCallback(async (value: string) => {
    if (value.trim().length < 2) {
      setSuggestions([]);
      setIsOpen(false);
      return;
    }

    setIsLoading(true);
    try {
      const results = await searchPlacesAction(value);
      setSuggestions(results);
      setIsOpen(results.length > 0);
    } catch {
      setSuggestions([]);
      setIsOpen(false);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setQuery(value);

    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => handleSearch(value), 300);
  };

  const handleSelectSuggestion = (place: PlaceResult) => {
    setQuery(place.label);
    setSuggestions([]);
    setIsOpen(false);
  };

  function applyFilters() {
    const maxPriceCents = parseMaxPrice(price);
    if (price.trim() && maxPriceCents === undefined) {
      setPriceError("Enter a price like 12.50, or leave blank.");
      return;
    }
    setIsOpen(false);
    router.push(rideSearchHref({
      destination: query, date, maxPriceCents, lowestPriceFirst: sort === "price",
    }));
  }

  function clearFilters() {
    setQuery("");
    setDate("");
    setPrice("");
    setPriceError("");
    setSort("time");
    setSuggestions([]);
    setIsOpen(false);
    router.push("/rides");
  }

  const hasFilters = filters.destination || filters.date ||
    filters.maxPriceCents !== undefined || filters.lowestPriceFirst;

  return (
    <div className="mb-8 rounded-xl border border-gray-100 dark:border-clemson-orange/20 bg-background p-4 shadow-sm">
      <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_11rem_9rem_11rem_auto]">
        {/* Location search with autocomplete */}
        <div className="relative min-w-0" ref={containerRef}>
          <Input
            label="Destination"
            placeholder="Search by city or location..."
            value={query}
            onChange={handleInputChange}
            onFocus={() => {
              if (suggestions.length > 0) setIsOpen(true);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                setIsOpen(false);
                applyFilters();
              }
            }}
            autoComplete="off"
            iconLeft={<MapPin className="h-4 w-4" />}
            iconRight={
              isLoading ? (
                <span className="text-xs text-gray-400 animate-pulse">...</span>
              ) : query ? (
                <button
                  type="button"
                  aria-label="Clear destination"
                  onClick={() => { setQuery(""); setSuggestions([]); setIsOpen(false); }}
                  className="pointer-events-auto cursor-pointer text-gray-400 hover:text-gray-600"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              ) : undefined
            }
          />

          {isOpen && suggestions.length > 0 && (
            <ul className="absolute z-50 mt-1 max-h-60 w-full overflow-auto rounded-lg border border-gray-100 dark:border-clemson-orange/20 bg-background shadow-lg">
              {suggestions.map((place, index) => (
                <li key={`${place.label}-${index}`}>
                  <button
                    type="button"
                    className="w-full px-4 py-2.5 text-left text-sm text-foreground hover:bg-clemson-orange/10 hover:text-clemson-orange transition-colors flex items-start gap-2"
                    onClick={() => handleSelectSuggestion(place)}
                  >
                    <MapPin className="h-3.5 w-3.5 mt-0.5 shrink-0 text-gray-400" />
                    {place.label}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="min-w-0">
          <DatePicker
            label="Date"
            value={date}
            onChange={setDate}
            placeholder="Pick a date"
          />
        </div>

        <Input
          label="Max per seat"
          inputMode="decimal"
          placeholder="Any price"
          iconLeft={<DollarSign className="h-4 w-4" />}
          value={price}
          error={priceError}
          onChange={(e) => {
            setPrice(e.target.value);
            setPriceError("");
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              applyFilters();
            }
          }}
        />

        <label className="flex min-w-0 flex-col gap-1.5 text-sm font-medium text-foreground">
          Sort by
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            className="rounded-lg border border-gray-200 bg-background px-3 py-2 font-normal focus:border-clemson-orange dark:border-clemson-orange/20"
          >
            <option value="time">Earliest departure</option>
            <option value="price">Lowest price</option>
          </select>
        </label>

        <Button type="button" onClick={applyFilters} className="w-full sm:col-span-2 lg:col-span-1">
          <Search className="h-4 w-4" />
          Search
        </Button>
      </div>

      {/* Active filters */}
      {hasFilters && (
        <div className="mt-3 flex flex-wrap items-center gap-2 text-sm text-gray-500">
          <span role="status" className="min-w-0 break-words">
            Showing results
            {filters.destination && <> for <strong>{filters.destination}</strong></>}
            {filters.date && <> on <strong>{filters.date}</strong></>}
            {filters.maxPriceCents !== undefined && (
              <> up to <strong>${(filters.maxPriceCents / 100).toFixed(2)}</strong> per seat</>
            )}
            {filters.lowestPriceFirst && " · Lowest price first"}
          </span>
          <button
            type="button"
            onClick={clearFilters}
            className="ml-2 text-clemson-orange hover:text-clemson-orange-dark font-medium transition-colors cursor-pointer"
          >
            Clear filters
          </button>
        </div>
      )}
    </div>
  );
}
