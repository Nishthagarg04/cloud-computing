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
  createFoundItem,
  updateFoundItem,
  archiveFoundItem,
  getMyFoundItems,
} from "../../services/firestore/foundItems.js";
import type { FoundItem } from "../../types/foundItem.js";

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

export default function FoundItemsPage() {
  const [items, setItems] = useState<FoundItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editingItem, setEditingItem] = useState<FoundItem | null>(null);
  const [archiveId, setArchiveId] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [itemName, setItemName] = useState("");
  const [category, setCategory] = useState("");
  const [description, setDescription] = useState("");
  const [color, setColor] = useState("");
  const [brand, setBrand] = useState("");
  const [dateFound, setDateFound] = useState("");
  const [locationFound, setLocationFound] = useState("");
  const [photo, setPhoto] = useState<File | null>(null);
  const [uploadedPhoto, setUploadedPhoto] = useState<string | null>(null);
  const [keywords, setKeywords] = useState("");

  async function loadItems() {
    setLoading(true);
    setError(null);

    try {
      const result = await getMyFoundItems(db, auth);
      setItems(result);
    } catch (err) {
      console.error(err);
      setError("Unable to load your found item reports.");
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
        item.locationFound,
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
    setFormError(null);
    setItemName("");
    setCategory("");
    setDescription("");
    setColor("");
    setBrand("");
    setDateFound("");
    setLocationFound("");
    setKeywords("");
  }

  function closeForm() {
    if (saving) return;

    setShowForm(false);
    resetForm();
  }


  function editItem(item: FoundItem) {
    setPhoto(null);
    setUploadedPhoto(null);
    setEditingItem(item);
    setFormError(null);
    setItemName(item.itemName);
    setCategory(item.category);
    setDescription(item.description);
    setColor(item.color);
    setBrand(item.brand);
    setDateFound(item.dateFound);
    setLocationFound(item.locationFound);
    setKeywords(item.keywords.join(", "));
    setShowForm(true);
  }

  async function handleArchive(item: FoundItem) {
    setSaving(true);
    setError(null);
    setSuccess(null);
    try {
      await archiveFoundItem(db, item.id);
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
        dateFound,
        locationFound: locationFound.trim(),
        imageUrl,
        keywords: keywordList,
      };
      setFormError(null);
      if (editingItem) {
        await updateFoundItem(db, editingItem.id, input);
      } else {
        await createFoundItem(db, auth, input);
      }
      setSuccess(editingItem ? "Report updated. Matching will refresh shortly." : "Report submitted.");

      setShowForm(false);
      resetForm();
      await loadItems();
    } catch (err) {
      console.error(err);
      setFormError(err instanceof Error && photo ? err.message : editingItem ? "Unable to update this report. It may no longer be active. Close and refresh to check its status." : "Unable to create the found item report. Check the required fields and try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="page-section found-items-page">
      <div className="page-header">
        <div>
          <p className="eyebrow">Your reports</p>
          <h1>Found Items</h1>
          <p className="page-description">
            Keep track of belongings you have found and reported.
          </p>
        </div>

        <button
          type="button"
          className="primary-button"
          disabled={saving} onClick={() => { resetForm(); setSuccess(null); setShowForm(true); }}
        >
          <Plus size={18} />
          Report found item
        </button>
      </div>

      <div className="found-items-toolbar">
        <div className="search-field">
          <Search size={18} />
          <input
            type="search"
            placeholder="Search your found reports..."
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
          <p>Loading your found item reports...</p>
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="empty-state found-empty-state">
          <div className="empty-state-icon">
            <FileSearch size={28} />
          </div>

          <h2>
            {items.length === 0
              ? "No found items reported yet"
              : "No matching reports"}
          </h2>

          <p>
            {items.length === 0
              ? "Report an item you found so its owner can have a better chance of recovering it."
              : "Try changing your search or status filter."}
          </p>

          {items.length === 0 && (
            <button
              type="button"
              className="primary-button"
              disabled={saving} onClick={() => { resetForm(); setSuccess(null); setShowForm(true); }}
            >
              <Plus size={18} />
              Report found item
            </button>
          )}
        </div>
      ) : (
        <div className="found-items-grid">
          {filteredItems.map((item) => (
            <article className="found-item-card" key={item.id}>
              <div className="found-item-image">
                {item.imageUrl ? (
                  <img src={item.imageUrl} alt={item.itemName} />
                ) : (
                  <FileSearch size={30} />
                )}
              </div>

              <div className="found-item-content">
                <div className="found-item-heading">
                  <div>
                    <h2>{item.itemName}</h2>
                    <p>{item.category}</p>
                  </div>

                  <span className={`status-badge status-${item.status}`}>
                    {item.status}
                  </span>
                </div>

                <p className="found-item-description">
                  {item.description}
                </p>

                <div className="found-item-meta">
                  <span>
                    <MapPin size={15} />
                    {item.locationFound}
                  </span>

                  <span>
                    <CalendarDays size={15} />
                    {formatDate(item.dateFound)}
                  </span>
                </div>

                {(item.color || item.brand) && (
                  <div className="found-item-details">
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
                <h2>{editingItem ? "Edit found item" : "Report a found item"}</h2>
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

            <form className="found-item-form" onSubmit={handleSubmit}>
              {formError && <div className="page-error" role="alert">{formError}</div>}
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
                  Date found
                  <input
                    required
                    type="date"
                    value={dateFound}
                    onChange={(event) => setDateFound(event.target.value)}
                  />
                </label>

                <label>
                  Location found
                  <input
                    required
                    value={locationFound}
                    onChange={(event) =>
                      setLocationFound(event.target.value)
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