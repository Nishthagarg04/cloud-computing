import ReportPhoto from "../../components/ReportPhoto.js";
import { uploadReportPhoto } from "../../services/reportImages.js";
import { FormEvent, useEffect, useMemo, useState } from "react";
import {
  CalendarDays,
  FileSearch,
  MapPin,
  Plus,
  Search,
  X,
} from "lucide-react";
import { auth, db } from "../../firebase.js";
import {
  createLostItem,
  updateLostItem,
  archiveLostItem,
  getMyLostItems,
} from "../../services/firestore/lostItems.js";
import type { LostItem } from "../../types/lostItem.js";

const categories = [
  "Electronics",
  "Documents",
  "Accessories",
  "Clothing",
  "Books",
  "Keys",
  "Wallet",
  "Other",
];

function formatDate(date: string) {
  if (!date) return "Date not provided";

  const parsed = new Date(date);

  if (Number.isNaN(parsed.getTime())) {
    return date;
  }

  return parsed.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export default function LostItemsPage() {
  const [items, setItems] = useState<LostItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editingItem, setEditingItem] = useState<LostItem | null>(null);
  const [archiveId, setArchiveId] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [itemName, setItemName] = useState("");
  const [category, setCategory] = useState("");
  const [description, setDescription] = useState("");
  const [color, setColor] = useState("");
  const [brand, setBrand] = useState("");
  const [dateLost, setDateLost] = useState("");
  const [locationLost, setLocationLost] = useState("");
  const [photo, setPhoto] = useState<File | null>(null);
  const [uploadedPhoto, setUploadedPhoto] = useState<string | null>(null);
  const [reviewMode, setReviewMode] = useState<"admin" | "finder">("admin");
  const [keywords, setKeywords] = useState("");

  async function loadItems() {
    setLoading(true);
    setError(null);

    try {
      const result = await getMyLostItems(db, auth);
      setItems(result);
    } catch (err) {
      console.error(err);
      setError("Unable to load your lost item reports.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadItems();
  }, []);

  const filteredItems = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();

    return items.filter((item) => {
      const matchesStatus =
        statusFilter === "all" || item.status === statusFilter;

      if (!matchesStatus) {
        return false;
      }

      if (!normalizedSearch) {
        return true;
      }

      return [
        item.itemName,
        item.category,
        item.description,
        item.color,
        item.brand,
        item.locationLost,
        ...item.keywords,
      ]
        .join(" ")
        .toLowerCase()
        .includes(normalizedSearch);
    });
  }, [items, search, statusFilter]);

  function resetForm() {
    setPhoto(null);
    setUploadedPhoto(null);
    setEditingItem(null);
    setReviewMode("admin");
    setFormError(null);
    setItemName("");
    setCategory("");
    setDescription("");
    setColor("");
    setBrand("");
    setDateLost("");
    setLocationLost("");
    setKeywords("");
  }

  function closeForm() {
    if (saving) return;

    setShowForm(false);
    resetForm();
  }


  function editItem(item: LostItem) {
    setPhoto(null);
    setUploadedPhoto(null);
    setEditingItem(item);
    setReviewMode(item.reviewMode ?? "admin");
    setFormError(null);
    setItemName(item.itemName);
    setCategory(item.category);
    setDescription(item.description);
    setColor(item.color);
    setBrand(item.brand);
    setDateLost(item.dateLost);
    setLocationLost(item.locationLost);
    setKeywords(item.keywords.join(", "));
    setShowForm(true);
  }

  async function handleArchive(item: LostItem) {
    setSaving(true);
    setError(null);
    setSuccess(null);
    try {
      await archiveLostItem(db, item.id);
      setArchiveId(null);
      setSuccess("Report archived. Its history is retained and it is no longer available for matching.");
      await loadItems();
    } catch {
      setError("Unable to archive this report. It may no longer be active. Refresh the page and try again.");
    } finally {
      setSaving(false);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setSaving(true);
    setError(null);

    try {
      const keywordList = keywords
        .split(",")
        .map((keyword) => keyword.trim().toLowerCase())
        .filter(Boolean);

      let imageUrl = uploadedPhoto ?? editingItem?.imageUrl ?? null;
      if (photo && !uploadedPhoto) {
        imageUrl = await uploadReportPhoto(photo);
        setUploadedPhoto(imageUrl);
      }
      const input = {
        itemName: itemName.trim(),
        category,
        description: description.trim(),
        color: color.trim(),
        brand: brand.trim(),
        dateLost,
        locationLost: locationLost.trim(),
        imageUrl,
        keywords: keywordList,
      };
      setFormError(null);
      if (editingItem) {
        await updateLostItem(db, editingItem.id, input);
      } else {
        await createLostItem(db, auth, { ...input, reviewMode });
      }
      setSuccess(editingItem ? "Report updated. Matching will refresh shortly." : "Report submitted.");

      setShowForm(false);
      resetForm();
      await loadItems();
    } catch (err) {
      console.error(err);
      setFormError(err instanceof Error && photo ? err.message : editingItem ? "Unable to update this report. It may no longer be active. Close and refresh to check its status." : "Unable to create the lost item report. Check the required fields and try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="page-section lost-items-page">
      <div className="page-header">
        <div>
          <p className="eyebrow">Your reports</p>
          <h1>Lost Items</h1>
          <p className="page-description">
            Keep track of belongings you have reported as lost.
          </p>
        </div>

        <button
          type="button"
          className="primary-button"
          disabled={saving} onClick={() => { resetForm(); setSuccess(null); setShowForm(true); }}
        >
          <Plus size={18} />
          Report lost item
        </button>
      </div>

      <div className="lost-items-toolbar">
        <div className="search-field">
          <Search size={18} />
          <input
            type="search"
            placeholder="Search your lost reports..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>

        <select
          className="filter-select"
          value={statusFilter}
          onChange={(event) => setStatusFilter(event.target.value)}
        >
          <option value="all">All statuses</option>
          <option value="active">Active</option>
          <option value="matched">Matched</option>
          <option value="claimed">Claimed</option>
          <option value="returned">Returned</option>
          <option value="archived">Archived</option>
        </select>
      </div>

      {success && <p role="status">{success}</p>}
      {error && <div className="page-error" role="alert">{error}</div>}

      {loading ? (
        <div className="empty-state">
          <div className="loading-spinner" />
          <p>Loading your lost item reports...</p>
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="empty-state lost-empty-state">
          <div className="empty-state-icon">
            <FileSearch size={28} />
          </div>

          <h2>
            {items.length === 0
              ? "No lost items reported yet"
              : "No matching reports"}
          </h2>

          <p>
            {items.length === 0
              ? "Report a lost item so the system can help identify potential matches."
              : "Try changing your search or status filter."}
          </p>

          {items.length === 0 && (
            <button
              type="button"
              className="primary-button"
              disabled={saving} onClick={() => { resetForm(); setSuccess(null); setShowForm(true); }}
            >
              <Plus size={18} />
              Report lost item
            </button>
          )}
        </div>
      ) : (
        <div className="lost-items-grid">
          {filteredItems.map((item) => (
            <article className="lost-item-card" key={item.id}>
              <div className="lost-item-image">
                {item.imageUrl ? (
                  <img src={item.imageUrl} alt={item.itemName} />
                ) : (
                  <FileSearch size={30} />
                )}
              </div>

              <div className="lost-item-content">
                <div className="lost-item-heading">
                  <div>
                    <h2>{item.itemName}</h2>
                    <p>{item.category}</p>
                  </div>

                  <span className={`status-badge status-${item.status}`}>
                    {item.status}
                  </span>
                </div>

                <p>Claim verification: {item.reviewMode === "finder" ? "Finder (admin only for disputes)" : "Administrator"}</p>
                <p className="lost-item-description">
                  {item.description}
                </p>

                <div className="lost-item-meta">
                  <span>
                    <MapPin size={15} />
                    {item.locationLost}
                  </span>

                  <span>
                    <CalendarDays size={15} />
                    {formatDate(item.dateLost)}
                  </span>
                </div>

                {(item.color || item.brand) && (
                  <div className="lost-item-details">
                    {item.color && <span>Color: {item.color}</span>}
                    {item.brand && <span>Brand: {item.brand}</span>}
                  </div>
                )}

                {item.status === "active" && (
                  archiveId === item.id ? (
                    <div>
                      <p>Archive this report? It will no longer be available for matching or claim approval.</p>
                      <div className="form-actions">
                        <button type="button" className="secondary-button" disabled={saving} onClick={() => setArchiveId(null)}>Cancel archive</button>
                        <button type="button" className="primary-button" disabled={saving} onClick={() => void handleArchive(item)}>{saving ? "Archiving..." : "Confirm archive"}</button>
                      </div>
                    </div>
                  ) : (
                    <div className="form-actions">
                      <button type="button" className="secondary-button" disabled={saving} onClick={() => editItem(item)}>Edit report</button>
                      <button type="button" className="secondary-button" disabled={saving} onClick={() => { setArchiveId(item.id); setSuccess(null); }}>Archive report</button>
                    </div>
                  )
                )}

              </div>
            </article>
          ))}
        </div>
      )}

      {showForm && (
        <div className="modal-backdrop" onMouseDown={closeForm}>
          <div
            className="modal-card"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <div className="modal-header">
              <div>
                <p className="eyebrow">{editingItem ? "Edit report" : "New report"}</p>
                <h2>{editingItem ? "Edit lost item" : "Report a lost item"}</h2>
              </div>

              <button
                type="button"
                className="icon-button"
                onClick={closeForm}
                disabled={saving}
                aria-label="Close"
              >
                <X size={20} />
              </button>
            </div>

            <form className="lost-item-form" onSubmit={handleSubmit}>
              {formError && <div className="page-error" role="alert">{formError}</div>}
              <label>Do you want administrator involvement?
                <select value={reviewMode} disabled={saving || !!editingItem} onChange={event => setReviewMode(event.target.value as "admin" | "finder")}>
                  <option value="admin">Yes ? administrator verifies ownership and confirms return</option>
                  <option value="finder">No ? finder verifies ownership and confirms return</option>
                </select>
                <small>This choice is fixed when you submit the report. Either participant can request administrator help if a dispute arises. Ownership proof is required in both options.</small>
              </label>
              <ReportPhoto file={photo} existingUrl={editingItem?.imageUrl ?? null} disabled={saving} onChange={(file) => { setPhoto(file); setUploadedPhoto(null); }} />
              <div className="form-grid">
                <label>
                  Item name
                  <input
                    required
                    value={itemName}
                    onChange={(event) => setItemName(event.target.value)}
                    placeholder="e.g. Black wallet"
                  />
                </label>

                <label>
                  Category
                  <select
                    required
                    value={category}
                    onChange={(event) => setCategory(event.target.value)}
                  >
                    <option value="">Select category</option>
                    {category && !categories.includes(category) && <option value={category}>{category}</option>}
                    {categories.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                </label>

                <label>
                  Date lost
                  <input
                    required
                    type="date"
                    value={dateLost}
                    onChange={(event) => setDateLost(event.target.value)}
                  />
                </label>

                <label>
                  Location lost
                  <input
                    required
                    value={locationLost}
                    onChange={(event) =>
                      setLocationLost(event.target.value)
                    }
                    placeholder="e.g. Central Library"
                  />
                </label>

                <label>
                  Color
                  <input
                    required
                    value={color}
                    onChange={(event) => setColor(event.target.value)}
                    placeholder="e.g. Black"
                  />
                </label>

                <label>
                  Brand
                  <input
                    required
                    value={brand}
                    onChange={(event) => setBrand(event.target.value)}
                    placeholder="e.g. Nike"
                  />
                </label>
              </div>

              <label>
                Description
                <textarea
                  required
                  rows={4}
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  placeholder="Describe the item and any identifying details..."
                />
              </label>

              <label>
                Keywords
                <input
                  value={keywords}
                  onChange={(event) => setKeywords(event.target.value)}
                  placeholder="wallet, black, leather"
                />
                <small>Separate keywords with commas.</small>
              </label>

              <div className="form-actions">
                <button
                  type="button"
                  className="secondary-button"
                  onClick={closeForm}
                  disabled={saving}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="primary-button"
                  disabled={saving}
                >
                  {saving ? "Saving..." : editingItem ? "Save changes" : "Submit report"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}