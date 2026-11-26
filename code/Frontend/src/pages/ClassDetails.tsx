import React, { useEffect, useState, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import axios from "axios";
import { API_BASE_URL } from "../config/api";
import Navbar from "../components/navbar";
import { useAuthContext } from "../context/Auth-Context";
import {
  IClassroomDetails,
  IFileRecord,
  IAssignment,
  IAssignmentSubmission,
} from "../interfaces/fileManagement";
import { toast } from "react-toastify";

const ClassDetails: React.FC = () => {
  const { classId } = useParams<{ classId: string }>();
  const navigate = useNavigate();
  const { role: contextRole } = useAuthContext();

  const getAuthHeaders = (extraHeaders: Record<string, string> = {}) => {
    const token = localStorage.getItem("authToken");
    return {
      ...extraHeaders,
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
  };

  const [classroom, setClassroom] = useState<IClassroomDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"materials" | "assignments">("materials");

  // Materials State
  const [files, setFiles] = useState<IFileRecord[]>([]);
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [showUploadForm, setShowUploadForm] = useState(false);
  const [uploadCategory, setUploadCategory] = useState("lecture_notes");
  const [uploadDescription, setUploadDescription] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [uploading, setUploading] = useState(false);

  // Assignments State
  const [assignments, setAssignments] = useState<IAssignment[]>([]);
  const [showCreateAssignment, setShowCreateAssignment] = useState(false);
  const [assignTitle, setAssignTitle] = useState("");
  const [assignDesc, setAssignDesc] = useState("");
  const [assignDueDate, setAssignDueDate] = useState("");
  const [assignMaxScore, setAssignMaxScore] = useState(100);
  const [creatingAssignment, setCreatingAssignment] = useState(false);

  // Submissions State (keyed by assignmentId)
  const [submissionsMap, setSubmissionsMap] = useState<{ [key: string]: IAssignmentSubmission[] }>({});
  const [openSubmissionsAssignId, setOpenSubmissionsAssignId] = useState<string | null>(null);
  const [submittingAssignId, setSubmittingAssignId] = useState<string | null>(null);
  const [submissionFile, setSubmissionFile] = useState<File | null>(null);
  const [submissionNotes, setSubmissionNotes] = useState("");
  const [submittingProgress, setSubmittingProgress] = useState<number | null>(null);

  // Robust property extractors supporting both camelCase and PascalCase
  const getFileId = (f: any): string => f?.id || f?.ID || "";
  const getFileName = (f: any): string => f?.fileName || f?.FileName || "Untitled File";
  const getFileCategory = (f: any): string => f?.category || f?.Category || "general_resource";
  const getFileDesc = (f: any): string => f?.description || f?.Description || "";
  const getFileSize = (f: any): number => f?.storedFile?.sizeBytes ?? f?.StoredFile?.SizeBytes ?? f?.sizeBytes ?? f?.SizeBytes ?? 0;
  const getFileUploader = (f: any): string => f?.user?.name || f?.User?.Name || f?.user?.Name || f?.userName || "Instructor";
  const getFileDate = (f: any): string => f?.createdAt || f?.CreatedAt || "";

  const getAssignId = (a: any): string => a?.id || a?.ID || "";
  const getAssignTitle = (a: any): string => a?.title || a?.Title || "Untitled Assignment";
  const getAssignDesc = (a: any): string => a?.description || a?.Description || "";
  const getAssignDueDate = (a: any): string => a?.dueDate || a?.DueDate || "";
  const getAssignMaxScore = (a: any): number => a?.maxScore ?? a?.MaxScore ?? 100;
  const getAssignUploader = (a: any): string => a?.user?.name || a?.User?.Name || "Instructor";
  const getAssignDate = (a: any): string => a?.createdAt || a?.CreatedAt || "";

  const getSubId = (s: any): string => s?.id || s?.ID || "";
  const getSubFileId = (s: any): string => s?.fileRecordId || s?.FileRecordID || s?.fileRecord?.id || s?.FileRecord?.ID || "";
  const getSubFileName = (s: any): string => s?.fileRecord?.fileName || s?.FileRecord?.FileName || s?.fileRecord?.FileName || s?.FileRecord?.fileName || "submission";
  const getSubNotes = (s: any): string => s?.submissionNotes || s?.SubmissionNotes || "";
  const getSubStatus = (s: any): string => s?.status || s?.Status || "submitted";
  const getSubVersion = (s: any): number => s?.version ?? s?.Version ?? 1;
  const getSubDate = (s: any): string => s?.submittedAt || s?.SubmittedAt || s?.createdAt || s?.CreatedAt || "";
  const getSubUserName = (s: any): string => s?.user?.name || s?.User?.Name || "Student";
  const getSubUserEmail = (s: any): string => s?.user?.email || s?.User?.Email || "";

  // 1. Fetch Classroom Info
  const fetchClassroomDetails = useCallback(async () => {
    if (!classId || classId === "undefined" || classId === "null") {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      let res;
      try {
        res = await axios.get(`${API_BASE_URL}/api/v1/classroom/${classId}`, {
          withCredentials: true,
          headers: getAuthHeaders(),
        });
      } catch (firstErr: any) {
        // Fallback to /api/v1/classes/:id
        if (firstErr.response?.status === 404 || !firstErr.response) {
          res = await axios.get(`${API_BASE_URL}/api/v1/classes/${classId}`, {
            withCredentials: true,
            headers: getAuthHeaders(),
          });
        } else {
          throw firstErr;
        }
      }
      setClassroom(res.data.classroom);
    } catch (err: any) {
      console.error("Error fetching classroom details:", err);
      toast.error(
        err.response?.data?.error ||
        (err.message ? `Error: ${err.message}` : "Failed to load classroom details")
      );
    } finally {
      setLoading(false);
    }
  }, [classId]);

  // 2. Fetch Class Materials
  const fetchFiles = useCallback(async () => {
    if (!classId || classId === "undefined") return;
    try {
      const url =
        selectedCategory && selectedCategory !== "all"
          ? `${API_BASE_URL}/api/v1/classroom/${classId}/files?category=${selectedCategory}`
          : `${API_BASE_URL}/api/v1/classroom/${classId}/files`;
      const res = await axios.get(url, {
        withCredentials: true,
        headers: getAuthHeaders(),
      });
      setFiles(res.data.files || []);
    } catch (err: any) {
      console.error("Error fetching files:", err);
    }
  }, [classId, selectedCategory]);

  // 3. Fetch Submissions for an Assignment
  const fetchSubmissions = async (assignmentId: string) => {
    if (!assignmentId) return;
    try {
      const res = await axios.get(
        `${API_BASE_URL}/api/v1/assignments/${assignmentId}/submissions`,
        {
          withCredentials: true,
          headers: getAuthHeaders(),
        }
      );
      setSubmissionsMap((prev) => ({
        ...prev,
        [assignmentId]: res.data.submissions || [],
      }));
    } catch (err: any) {
      console.error("Error fetching submissions:", err);
    }
  };

  // 4. Fetch Assignments
  const fetchAssignments = useCallback(async () => {
    if (!classId || classId === "undefined") return;
    try {
      const res = await axios.get(`${API_BASE_URL}/api/v1/classroom/${classId}/assignments`, {
        withCredentials: true,
        headers: getAuthHeaders(),
      });
      const list: IAssignment[] = res.data.assignments || [];
      setAssignments(list);

      // Pre-fetch submissions for each assignment
      list.forEach((assign) => {
        const aId = getAssignId(assign);
        if (aId) {
          fetchSubmissions(aId);
        }
      });
    } catch (err: any) {
      console.error("Error fetching assignments:", err);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [classId]);

  useEffect(() => {
    fetchClassroomDetails();
    fetchFiles();
    fetchAssignments();
  }, [fetchClassroomDetails, fetchFiles, fetchAssignments]);

  // Teacher or Creator Check
  const isTeacher = Boolean(classroom?.isTeacher || contextRole === "teacher");

  // Handle Material Upload
  const handleMaterialUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile) {
      toast.error("Please select a file to upload");
      return;
    }

    const formData = new FormData();
    formData.append("file", selectedFile);
    formData.append("category", uploadCategory);
    formData.append("description", uploadDescription);

    setUploading(true);
    setUploadProgress(10);

    try {
      await axios.post(`${API_BASE_URL}/api/v1/classroom/${classId}/files`, formData, {
        withCredentials: true,
        headers: getAuthHeaders({ "Content-Type": "multipart/form-data" }),
        onUploadProgress: (progressEvent) => {
          if (progressEvent.total) {
            const pct = Math.round((progressEvent.loaded * 100) / progressEvent.total);
            setUploadProgress(pct);
          }
        },
      });

      toast.success("File uploaded and secured successfully!");
      setSelectedFile(null);
      setUploadDescription("");
      setShowUploadForm(false);
      setUploadProgress(null);
      fetchFiles();
    } catch (err: any) {
      console.error("Upload failed:", err);
      toast.error(err.response?.data?.error || "Failed to upload file");
      setUploadProgress(null);
    } finally {
      setUploading(false);
    }
  };

  // Handle File Download (Presigned URL)
  const handleDownloadFile = async (fileId: string, defaultName: string) => {
    if (!fileId) {
      toast.error("File identifier is missing");
      return;
    }
    try {
      toast.info("Generating secure download link...", { autoClose: 1500 });
      const res = await axios.get(`${API_BASE_URL}/api/v1/files/${fileId}/download`, {
        withCredentials: true,
        headers: getAuthHeaders(),
      });
      if (res.data?.downloadUrl) {
        window.open(res.data.downloadUrl, "_blank");
      } else {
        toast.error("Download URL not available");
      }
    } catch (err: any) {
      console.error("Download error:", err);
      toast.error(err.response?.data?.error || "Unable to download file");
    }
  };

  // Handle File Delete
  const handleDeleteFile = async (fileId: string) => {
    if (!fileId) return;
    if (!window.confirm("Are you sure you want to delete this file?")) return;
    try {
      await axios.delete(`${API_BASE_URL}/api/v1/files/${fileId}`, {
        withCredentials: true,
        headers: getAuthHeaders(),
      });
      toast.success("File deleted successfully");
      fetchFiles();
    } catch (err: any) {
      console.error("Delete error:", err);
      toast.error(err.response?.data?.error || "Failed to delete file");
    }
  };

  // Handle Assignment Creation
  const handleCreateAssignment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignTitle.trim()) {
      toast.error("Assignment title is required");
      return;
    }

    setCreatingAssignment(true);
    try {
      await axios.post(
        `${API_BASE_URL}/api/v1/classroom/${classId}/assignments`,
        {
          title: assignTitle,
          description: assignDesc,
          dueDate: assignDueDate,
          maxScore: Number(assignMaxScore),
        },
        {
          withCredentials: true,
          headers: getAuthHeaders(),
        }
      );
      toast.success("Assignment published successfully!");
      setAssignTitle("");
      setAssignDesc("");
      setAssignDueDate("");
      setShowCreateAssignment(false);
      fetchAssignments();
    } catch (err: any) {
      console.error("Create assignment error:", err);
      toast.error(err.response?.data?.error || "Failed to create assignment");
    } finally {
      setCreatingAssignment(false);
    }
  };

  // Handle Student Assignment Submission
  const handleAssignmentSubmit = async (e: React.FormEvent, assignmentId: string) => {
    e.preventDefault();
    if (!submissionFile) {
      toast.error("Please choose a file to submit");
      return;
    }

    const formData = new FormData();
    formData.append("file", submissionFile);
    formData.append("notes", submissionNotes);

    setSubmittingProgress(15);
    try {
      await axios.post(
        `${API_BASE_URL}/api/v1/assignments/${assignmentId}/submit`,
        formData,
        {
          withCredentials: true,
          headers: getAuthHeaders({ "Content-Type": "multipart/form-data" }),
          onUploadProgress: (progressEvent) => {
            if (progressEvent.total) {
              const pct = Math.round((progressEvent.loaded * 100) / progressEvent.total);
              setSubmittingProgress(pct);
            }
          },
        }
      );

      toast.success("Assignment submitted successfully!");
      setSubmittingAssignId(null);
      setSubmissionFile(null);
      setSubmissionNotes("");
      setSubmittingProgress(null);
      fetchSubmissions(assignmentId);
    } catch (err: any) {
      console.error("Submission error:", err);
      toast.error(err.response?.data?.error || "Failed to submit assignment");
      setSubmittingProgress(null);
    }
  };

  // Format Bytes helper
  const formatBytes = (bytes: number) => {
    if (!bytes || isNaN(bytes)) return "0 B";
    const k = 1024;
    const sizes = ["B", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + " " + sizes[i];
  };

  // Category Badge Styler
  const getCategoryBadge = (cat: string) => {
    switch (cat) {
      case "lecture_notes":
        return <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">Lecture Notes</span>;
      case "study_material":
        return <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-purple-100 text-purple-800">Study Material</span>;
      case "syllabus":
        return <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-100 text-emerald-800">Syllabus</span>;
      case "assignment_question":
        return <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-amber-100 text-amber-800">Assignment Question</span>;
      default:
        return <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-800">General Resource</span>;
    }
  };

  // File Icon helper
  const getFileIcon = (fileName?: string) => {
    if (!fileName) return "📁";
    const ext = fileName.split(".").pop()?.toLowerCase();
    if (ext === "pdf") return "📄";
    if (["docx", "doc"].includes(ext || "")) return "📝";
    if (["pptx", "ppt"].includes(ext || "")) return "📊";
    if (["xlsx", "xls", "csv"].includes(ext || "")) return "📈";
    if (["jpg", "jpeg", "png", "webp"].includes(ext || "")) return "🖼️";
    if (ext === "zip") return "🗜️";
    return "📁";
  };

  // Filtered Files by Search (Safe property access)
  const filteredFiles = files.filter((f) => {
    const name = getFileName(f).toLowerCase();
    const desc = getFileDesc(f).toLowerCase();
    const q = (searchQuery || "").toLowerCase();
    return name.includes(q) || desc.includes(q);
  });

  if (!classId || classId === "undefined" || classId === "null") {
    return (
      <div className="min-h-screen bg-gray-50 flex flex-col">
        <Navbar />
        <div className="flex-1 flex flex-col justify-center items-center px-4">
          <div className="bg-white p-8 rounded-xl border border-gray-200 shadow-sm max-w-md w-full text-center">
            <div className="text-4xl mb-3">⚠️</div>
            <h2 className="text-xl font-bold text-gray-800 mb-2">Classroom ID Missing</h2>
            <p className="text-gray-600 text-sm mb-6">
              The classroom identifier is invalid or missing in the link.
            </p>
            <div className="flex flex-col gap-2.5">
              <button
                onClick={() => {
                  fetchClassroomDetails();
                  fetchFiles();
                  fetchAssignments();
                }}
                className="bg-blue-600 text-white px-6 py-2.5 rounded-lg text-sm font-semibold hover:bg-blue-700 transition"
              >
                🔄 Retry Loading
              </button>
              <button
                onClick={() => navigate("/class")}
                className="text-gray-600 hover:text-blue-600 text-sm font-medium py-1.5 transition"
              >
                &larr; Back to Classes
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex flex-col">
        <Navbar />
        <div className="flex-1 flex justify-center items-center">
          <div className="text-gray-600 text-lg">Loading classroom details & files...</div>
        </div>
      </div>
    );
  }

  if (!classroom) {
    return (
      <div className="min-h-screen bg-gray-50 flex flex-col">
        <Navbar />
        <div className="flex-1 flex flex-col justify-center items-center px-4">
          <div className="bg-white p-8 rounded-xl border border-gray-200 shadow-sm max-w-md w-full text-center">
            <div className="text-4xl mb-3">🏫</div>
            <h2 className="text-xl font-bold text-gray-800 mb-2">Classroom Not Found</h2>
            <p className="text-gray-600 text-sm mb-6">
              We couldn&apos;t find this classroom. It may have been removed or you may have an outdated link.
            </p>
            <div className="flex flex-col gap-2.5">
              <button
                onClick={() => {
                  fetchClassroomDetails();
                  fetchFiles();
                  fetchAssignments();
                }}
                className="bg-blue-600 text-white px-6 py-2.5 rounded-lg text-sm font-semibold hover:bg-blue-700 transition"
              >
                🔄 Retry Loading
              </button>
              <button
                onClick={() => navigate("/class")}
                className="text-gray-600 hover:text-blue-600 text-sm font-medium py-1.5 transition"
              >
                &larr; Back to Classes
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const classroomName = classroom.name || (classroom as any).Name || "Classroom";
  const classroomStream = classroom.stream || (classroom as any).Stream || "";
  const classroomSubject = classroom.subject || (classroom as any).Subject || "";
  const classroomYear = classroom.year || (classroom as any).Year || "";
  const classroomTeacherName =
    classroom.teacher?.name || (classroom.teacher as any)?.Name || "Instructor";
  const classroomUrl = classroom.url || (classroom as any).URL || "";

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <Navbar />

      {/* Classroom Banner */}
      <div className="bg-white border-b shadow-sm">
        <div className="max-w-6xl mx-auto px-4 py-8">
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
            <div>
              <div className="flex items-center gap-3">
                <h1 className="text-3xl font-extrabold text-gray-900">{classroomName}</h1>
                <span
                  className={`text-xs font-semibold px-3 py-1 rounded-full ${
                    isTeacher ? "bg-amber-100 text-amber-800" : "bg-blue-100 text-blue-800"
                  }`}
                >
                  {isTeacher ? "Instructor / Teacher View" : "Student View"}
                </span>
              </div>
              <p className="text-gray-600 mt-1">
                <strong>Subject:</strong> {classroomSubject} &nbsp;|&nbsp;
                <strong> Stream:</strong> {classroomStream} &nbsp;|&nbsp;
                <strong> Year:</strong> {classroomYear} &nbsp;|&nbsp;
                <strong> Teacher:</strong> {classroomTeacherName}
              </p>
            </div>

            <div className="flex items-center gap-3">
              {classroomUrl && (
                <a
                  href={classroomUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="bg-green-600 hover:bg-green-700 text-white px-5 py-2.5 rounded-lg font-medium shadow-sm transition flex items-center gap-2"
                >
                  <span>📹</span> Join Live Meet
                </a>
              )}
            </div>
          </div>

          {/* Navigation Tabs */}
          <div className="flex gap-4 mt-8 border-b border-gray-200">
            <button
              onClick={() => setActiveTab("materials")}
              className={`pb-3 px-2 font-semibold text-sm border-b-2 transition ${
                activeTab === "materials"
                  ? "border-blue-600 text-blue-600"
                  : "border-transparent text-gray-500 hover:text-gray-700"
              }`}
            >
              📚 Study Materials & Resources ({files.length})
            </button>
            <button
              onClick={() => setActiveTab("assignments")}
              className={`pb-3 px-2 font-semibold text-sm border-b-2 transition ${
                activeTab === "assignments"
                  ? "border-blue-600 text-blue-600"
                  : "border-transparent text-gray-500 hover:text-gray-700"
              }`}
            >
              📝 Assignments & Submissions ({assignments.length})
            </button>
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      <main className="max-w-6xl mx-auto px-4 py-8 flex-1 w-full">
        {/* ========================================================= */}
        {/* TAB 1: STUDY MATERIALS & FILES */}
        {/* ========================================================= */}
        {activeTab === "materials" && (
          <div className="space-y-6">
            {/* Header controls: Search, Category, and Teacher Upload Button */}
            <div className="flex flex-col md:flex-row justify-between items-center gap-4 bg-white p-4 rounded-xl shadow-sm border border-gray-200">
              <div className="flex flex-1 flex-col sm:flex-row gap-3 w-full">
                <input
                  type="text"
                  placeholder="Search materials by title or description..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="px-4 py-2 border rounded-lg text-sm bg-gray-50 focus:outline-none focus:ring-2 focus:ring-blue-500 flex-1"
                />
                <select
                  value={selectedCategory}
                  onChange={(e) => setSelectedCategory(e.target.value)}
                  className="px-4 py-2 border rounded-lg text-sm bg-gray-50 focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="all">All Categories</option>
                  <option value="lecture_notes">Lecture Notes</option>
                  <option value="study_material">Study Material</option>
                  <option value="syllabus">Syllabus</option>
                  <option value="assignment_question">Assignment Questions</option>
                  <option value="general_resource">General Resources</option>
                </select>
              </div>

              {isTeacher && (
                <button
                  onClick={() => setShowUploadForm(!showUploadForm)}
                  className="bg-blue-600 hover:bg-blue-700 text-white px-5 py-2 rounded-lg font-medium text-sm transition shadow-sm whitespace-nowrap w-full sm:w-auto flex items-center justify-center gap-2"
                >
                  <span>{showUploadForm ? "✖ Cancel" : "📤 Upload Material"}</span>
                </button>
              )}
            </div>

            {/* Teacher Upload Form Panel */}
            {isTeacher && showUploadForm && (
              <div className="bg-white p-6 rounded-xl shadow-md border border-blue-200 transition">
                <h3 className="text-lg font-bold text-gray-800 mb-4">
                  Upload Educational Material
                </h3>
                <form onSubmit={handleMaterialUpload} className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Select File (Max 50MB)
                      </label>
                      <input
                        type="file"
                        onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                        className="w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-md file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 border border-gray-300 rounded-lg p-1"
                        required
                      />
                      <p className="text-xs text-gray-500 mt-1">
                        Supported: PDF, DOCX, PPTX, XLSX, TXT, CSV, JPG, PNG, WEBP, ZIP. Executables are strictly blocked.
                      </p>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Material Category
                      </label>
                      <select
                        value={uploadCategory}
                        onChange={(e) => setUploadCategory(e.target.value)}
                        className="w-full px-4 py-2 border rounded-lg text-sm bg-white"
                      >
                        <option value="lecture_notes">Lecture Notes</option>
                        <option value="study_material">Study Material</option>
                        <option value="syllabus">Syllabus</option>
                        <option value="assignment_question">Assignment Question/Prompt</option>
                        <option value="general_resource">General Resource</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Description (Optional)
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Unit 3 Trees & Graphs slides with example questions"
                      value={uploadDescription}
                      onChange={(e) => setUploadDescription(e.target.value)}
                      className="w-full px-4 py-2 border rounded-lg text-sm"
                    />
                  </div>

                  {uploadProgress !== null && (
                    <div className="w-full bg-gray-200 rounded-full h-2.5">
                      <div
                        className="bg-blue-600 h-2.5 rounded-full transition-all duration-300"
                        style={{ width: `${uploadProgress}%` }}
                      ></div>
                      <p className="text-xs text-gray-600 text-right mt-1">
                        Uploading & Scanning: {uploadProgress}%
                      </p>
                    </div>
                  )}

                  <div className="flex justify-end gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => setShowUploadForm(false)}
                      className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg text-sm hover:bg-gray-100"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={uploading}
                      className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-2 rounded-lg text-sm font-medium transition disabled:opacity-50"
                    >
                      {uploading ? "Uploading & Deduplicating..." : "Confirm Upload"}
                    </button>
                  </div>
                </form>
              </div>
            )}

            {/* Files Grid / List */}
            {filteredFiles.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredFiles.map((file, idx) => {
                  const fileId = getFileId(file) || `file-${idx}`;
                  const fileName = getFileName(file);
                  const category = getFileCategory(file);
                  const description = getFileDesc(file);
                  const sizeBytes = getFileSize(file);
                  const uploader = getFileUploader(file);
                  const createdAt = getFileDate(file);

                  return (
                    <div
                      key={fileId}
                      className="bg-white rounded-xl shadow-sm border border-gray-200 p-5 hover:shadow-md transition flex flex-col justify-between"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-3 mb-2">
                          <div className="flex items-center gap-2">
                            <span className="text-2xl">{getFileIcon(fileName)}</span>
                            <h4
                              className="font-bold text-gray-900 text-base line-clamp-1"
                              title={fileName}
                            >
                              {fileName}
                            </h4>
                          </div>
                          {getCategoryBadge(category)}
                        </div>

                        {description && (
                          <p className="text-gray-600 text-sm mb-3 line-clamp-2">
                            {description}
                          </p>
                        )}

                        <div className="text-xs text-gray-500 space-y-1 mb-4">
                          <p>
                            <strong>Size:</strong> {formatBytes(sizeBytes)}
                          </p>
                          <p>
                            <strong>Uploaded by:</strong> {uploader}
                          </p>
                          {createdAt && (
                            <p>
                              <strong>Date:</strong>{" "}
                              {!isNaN(new Date(createdAt).getTime())
                                ? new Date(createdAt).toLocaleDateString()
                                : "Recently"}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center justify-between border-t pt-3 mt-2">
                        <button
                          onClick={() => handleDownloadFile(fileId, fileName)}
                          className="bg-blue-50 text-blue-700 hover:bg-blue-100 px-4 py-1.5 rounded-lg text-sm font-semibold transition flex items-center gap-1.5"
                        >
                          <span>⬇️</span> Download
                        </button>

                        {isTeacher && (
                          <button
                            onClick={() => handleDeleteFile(fileId)}
                            className="text-red-500 hover:text-red-700 text-sm font-medium transition px-2 py-1"
                            title="Delete File"
                          >
                            🗑️ Delete
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="bg-white rounded-xl border border-gray-200 p-12 text-center">
                <span className="text-5xl block mb-3">📁</span>
                <h3 className="text-lg font-bold text-gray-800">No materials found</h3>
                <p className="text-gray-500 text-sm mt-1">
                  {isTeacher
                    ? "Upload notes, slide decks, or syllabus documents using the button above."
                    : "No study materials have been published in this classroom yet."}
                </p>
              </div>
            )}
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 2: ASSIGNMENTS & SUBMISSIONS */}
        {/* ========================================================= */}
        {activeTab === "assignments" && (
          <div className="space-y-6">
            {/* Header: Teacher Create Assignment Button */}
            {isTeacher && (
              <div className="flex justify-end">
                <button
                  onClick={() => setShowCreateAssignment(!showCreateAssignment)}
                  className="bg-blue-600 hover:bg-blue-700 text-white px-5 py-2.5 rounded-lg font-medium text-sm transition shadow-sm flex items-center gap-2"
                >
                  <span>{showCreateAssignment ? "✖ Cancel" : "➕ Create Assignment"}</span>
                </button>
              </div>
            )}

            {/* Create Assignment Form */}
            {isTeacher && showCreateAssignment && (
              <div className="bg-white p-6 rounded-xl shadow-md border border-blue-200">
                <h3 className="text-lg font-bold text-gray-800 mb-4">Create New Assignment</h3>
                <form onSubmit={handleCreateAssignment} className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Assignment Title *
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Lab Assignment 4: Binary Search Trees Implementation"
                      value={assignTitle}
                      onChange={(e) => setAssignTitle(e.target.value)}
                      className="w-full px-4 py-2 border rounded-lg text-sm"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Instructions & Description
                    </label>
                    <textarea
                      rows={3}
                      placeholder="Describe the tasks, guidelines, and submission expectations..."
                      value={assignDesc}
                      onChange={(e) => setAssignDesc(e.target.value)}
                      className="w-full px-4 py-2 border rounded-lg text-sm"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Due Date
                      </label>
                      <input
                        type="datetime-local"
                        value={assignDueDate}
                        onChange={(e) => setAssignDueDate(e.target.value)}
                        className="w-full px-4 py-2 border rounded-lg text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Max Score / Points
                      </label>
                      <input
                        type="number"
                        min="1"
                        value={assignMaxScore}
                        onChange={(e) => setAssignMaxScore(Number(e.target.value))}
                        className="w-full px-4 py-2 border rounded-lg text-sm"
                      />
                    </div>
                  </div>

                  <div className="flex justify-end gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => setShowCreateAssignment(false)}
                      className="px-4 py-2 border rounded-lg text-sm"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={creatingAssignment}
                      className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-2 rounded-lg text-sm font-medium"
                    >
                      {creatingAssignment ? "Publishing..." : "Publish Assignment"}
                    </button>
                  </div>
                </form>
              </div>
            )}

            {/* Assignments List */}
            {assignments.length > 0 ? (
              <div className="space-y-6">
                {assignments.map((assignment, aIdx) => {
                  const assignId = getAssignId(assignment) || `assign-${aIdx}`;
                  const title = getAssignTitle(assignment);
                  const desc = getAssignDesc(assignment);
                  const dueDate = getAssignDueDate(assignment);
                  const maxScore = getAssignMaxScore(assignment);
                  const uploader = getAssignUploader(assignment);
                  const createdAt = getAssignDate(assignment);

                  const submissions = submissionsMap[assignId] || [];
                  const isPastDue =
                    dueDate &&
                    !isNaN(new Date(dueDate).getTime()) &&
                    new Date(dueDate) < new Date();
                  const mySubmission = !isTeacher && submissions.length > 0 ? submissions[0] : null;

                  return (
                    <div
                      key={assignId}
                      className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 space-y-4"
                    >
                      <div className="flex flex-col sm:flex-row justify-between items-start gap-2 border-b pb-4">
                        <div>
                          <h3 className="text-xl font-bold text-gray-900">{title}</h3>
                          <p className="text-sm text-gray-500 mt-1">
                            Published by {uploader} on{" "}
                            {createdAt && !isNaN(new Date(createdAt).getTime())
                              ? new Date(createdAt).toLocaleDateString()
                              : "Recently"}
                          </p>
                        </div>
                        <div className="flex flex-col sm:items-end gap-1">
                          <span
                            className={`text-xs font-semibold px-3 py-1 rounded-full ${
                              isPastDue
                                ? "bg-red-100 text-red-700"
                                : "bg-emerald-100 text-emerald-700"
                            }`}
                          >
                            {isPastDue ? "⚠️ Past Due Date" : "⏳ Active Assignment"}
                          </span>
                          {dueDate && (
                            <span className="text-xs text-gray-500">
                              Due: {!isNaN(new Date(dueDate).getTime())
                                ? new Date(dueDate).toLocaleString()
                                : dueDate}
                            </span>
                          )}
                          <span className="text-xs font-medium text-gray-600">
                            Max Points: {maxScore}
                          </span>
                        </div>
                      </div>

                      {desc && (
                        <p className="text-gray-700 text-sm whitespace-pre-line">
                          {desc}
                        </p>
                      )}

                      {/* STUDENT VIEW: My Submission Status & Upload Form */}
                      {!isTeacher && (
                        <div className="bg-gray-50 p-4 rounded-xl border border-gray-200 mt-4 space-y-3">
                          <h4 className="font-semibold text-gray-800 text-sm">
                            Your Submission Status:
                          </h4>

                          {mySubmission ? (
                            <div className="bg-white p-4 rounded-lg border border-emerald-200 space-y-2">
                              <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                  <span className="text-xl">✅</span>
                                  <div>
                                    <p className="font-bold text-gray-900 text-sm">
                                      {getSubFileName(mySubmission)}
                                    </p>
                                    <p className="text-xs text-gray-500">
                                      Version {getSubVersion(mySubmission)} | Submitted:{" "}
                                      {getSubDate(mySubmission) && !isNaN(new Date(getSubDate(mySubmission)).getTime())
                                        ? new Date(getSubDate(mySubmission)).toLocaleString()
                                        : "Submitted"}{" "}
                                      |{" "}
                                      <span
                                        className={`font-semibold ${
                                          getSubStatus(mySubmission) === "late"
                                            ? "text-red-600"
                                            : "text-green-600"
                                        }`}
                                      >
                                        {getSubStatus(mySubmission).toUpperCase()}
                                      </span>
                                    </p>
                                  </div>
                                </div>

                                {getSubFileId(mySubmission) && (
                                  <button
                                    onClick={() =>
                                      handleDownloadFile(
                                        getSubFileId(mySubmission),
                                        getSubFileName(mySubmission)
                                      )
                                    }
                                    className="bg-blue-50 text-blue-700 px-3 py-1.5 rounded-md text-xs font-semibold hover:bg-blue-100"
                                  >
                                    ⬇️ Download
                                  </button>
                                )}
                              </div>

                              {getSubNotes(mySubmission) && (
                                <p className="text-xs text-gray-600 bg-gray-50 p-2 rounded">
                                  <strong>Notes:</strong> {getSubNotes(mySubmission)}
                                </p>
                              )}

                              <div className="pt-2">
                                <button
                                  onClick={() =>
                                    setSubmittingAssignId(
                                      submittingAssignId === assignId ? null : assignId
                                    )
                                  }
                                  className="text-xs text-blue-600 hover:underline font-semibold"
                                >
                                  {submittingAssignId === assignId
                                    ? "Cancel Update"
                                    : "🔄 Submit Revised Version"}
                                </button>
                              </div>
                            </div>
                          ) : (
                            <div className="flex items-center justify-between">
                              <p className="text-sm text-gray-500">
                                You have not submitted work for this assignment yet.
                              </p>
                              <button
                                onClick={() =>
                                  setSubmittingAssignId(
                                    submittingAssignId === assignId ? null : assignId
                                  )
                                }
                                className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-sm font-semibold"
                              >
                                📤 Submit Work
                              </button>
                            </div>
                          )}

                          {/* Submission Form Modal / Inline Box */}
                          {submittingAssignId === assignId && (
                            <form
                              onSubmit={(e) => handleAssignmentSubmit(e, assignId)}
                              className="mt-4 p-4 bg-white border border-blue-300 rounded-lg space-y-3"
                            >
                              <h5 className="font-bold text-sm text-gray-800">
                                {mySubmission ? "Upload Revised Submission" : "Upload Submission File"}
                              </h5>
                              <div>
                                <label className="block text-xs font-semibold text-gray-700 mb-1">
                                  File (Max 25MB - PDF, DOCX, ZIP, etc.)
                                </label>
                                <input
                                  type="file"
                                  onChange={(e) =>
                                    setSubmissionFile(e.target.files?.[0] || null)
                                  }
                                  className="w-full text-xs text-gray-500 file:mr-4 file:py-1.5 file:px-3 file:rounded file:border-0 file:bg-blue-50 file:text-blue-700 border p-1 rounded"
                                  required
                                />
                              </div>

                              <div>
                                <label className="block text-xs font-semibold text-gray-700 mb-1">
                                  Notes for Teacher (Optional)
                                </label>
                                <input
                                  type="text"
                                  placeholder="e.g. Completed all test cases, lab report attached on page 4."
                                  value={submissionNotes}
                                  onChange={(e) => setSubmissionNotes(e.target.value)}
                                  className="w-full px-3 py-1.5 border rounded text-xs"
                                />
                              </div>

                              {submittingProgress !== null && (
                                <div className="w-full bg-gray-200 rounded-full h-2">
                                  <div
                                    className="bg-blue-600 h-2 rounded-full"
                                    style={{ width: `${submittingProgress}%` }}
                                  ></div>
                                </div>
                              )}

                              <div className="flex justify-end gap-2 pt-1">
                                <button
                                  type="button"
                                  onClick={() => setSubmittingAssignId(null)}
                                  className="px-3 py-1.5 border rounded text-xs"
                                >
                                  Cancel
                                </button>
                                <button
                                  type="submit"
                                  className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-1.5 rounded text-xs font-semibold"
                                >
                                  Submit Assignment
                                </button>
                              </div>
                            </form>
                          )}
                        </div>
                      )}

                      {/* TEACHER VIEW: View Student Submissions */}
                      {isTeacher && (
                        <div className="border-t pt-3">
                          <button
                            onClick={() =>
                              setOpenSubmissionsAssignId(
                                openSubmissionsAssignId === assignId ? null : assignId
                              )
                            }
                            className="bg-gray-100 hover:bg-gray-200 text-gray-800 px-4 py-2 rounded-lg text-sm font-semibold transition flex items-center gap-2"
                          >
                            <span>📥</span>
                            {openSubmissionsAssignId === assignId
                              ? "Hide Submissions"
                              : `View Submissions (${submissions.length})`}
                          </button>

                          {openSubmissionsAssignId === assignId && (
                            <div className="mt-4 overflow-x-auto">
                              {submissions.length > 0 ? (
                                <table className="min-w-full bg-white border rounded-lg text-sm">
                                  <thead className="bg-gray-100 text-gray-700">
                                    <tr>
                                      <th className="py-2.5 px-4 text-left">Student</th>
                                      <th className="py-2.5 px-4 text-left">Submitted File</th>
                                      <th className="py-2.5 px-4 text-left">Submitted At</th>
                                      <th className="py-2.5 px-4 text-left">Status</th>
                                      <th className="py-2.5 px-4 text-left">Action</th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-gray-200">
                                    {submissions.map((sub, sIdx) => {
                                      const sId = getSubId(sub) || `sub-${sIdx}`;
                                      const sUser = getSubUserName(sub);
                                      const sEmail = getSubUserEmail(sub);
                                      const sFile = getSubFileName(sub);
                                      const sFileId = getSubFileId(sub);
                                      const sDate = getSubDate(sub);
                                      const sStatus = getSubStatus(sub);
                                      const sVer = getSubVersion(sub);
                                      const sNotes = getSubNotes(sub);

                                      return (
                                        <tr key={sId} className="hover:bg-gray-50">
                                          <td className="py-3 px-4">
                                            <p className="font-semibold text-gray-900">{sUser}</p>
                                            {sEmail && (
                                              <p className="text-xs text-gray-500">{sEmail}</p>
                                            )}
                                          </td>
                                          <td className="py-3 px-4">
                                            <p className="font-medium text-gray-800">{sFile}</p>
                                            {sNotes && (
                                              <p className="text-xs text-gray-500 italic">
                                                "{sNotes}"
                                              </p>
                                            )}
                                          </td>
                                          <td className="py-3 px-4 text-gray-600 text-xs">
                                            {sDate && !isNaN(new Date(sDate).getTime())
                                              ? new Date(sDate).toLocaleString()
                                              : "Recently"}
                                          </td>
                                          <td className="py-3 px-4">
                                            <span
                                              className={`text-xs px-2.5 py-0.5 rounded-full font-semibold ${
                                                sStatus === "late"
                                                  ? "bg-red-100 text-red-700"
                                                  : "bg-green-100 text-green-700"
                                              }`}
                                            >
                                              {sStatus.toUpperCase()} (v{sVer})
                                            </span>
                                          </td>
                                          <td className="py-3 px-4">
                                            {sFileId && (
                                              <button
                                                onClick={() => handleDownloadFile(sFileId, sFile)}
                                                className="bg-blue-600 hover:bg-blue-700 text-white px-3 py-1.5 rounded-md text-xs font-medium"
                                              >
                                                ⬇️ Download
                                              </button>
                                            )}
                                          </td>
                                        </tr>
                                      );
                                    })}
                                  </tbody>
                                </table>
                              ) : (
                                <p className="text-gray-500 text-sm py-4 italic">
                                  No students have submitted this assignment yet.
                                </p>
                              )}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="bg-white rounded-xl border border-gray-200 p-12 text-center">
                <span className="text-5xl block mb-3">📝</span>
                <h3 className="text-lg font-bold text-gray-800">No assignments created yet</h3>
                <p className="text-gray-500 text-sm mt-1">
                  {isTeacher
                    ? "Click 'Create Assignment' above to publish assignments and track student submissions."
                    : "No assignments are currently posted for this classroom."}
                </p>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
};

export default ClassDetails;
