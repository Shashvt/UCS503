import React, { useState, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import Navbar from "../components/navbar";
import axios from "axios";
import { API_BASE_URL } from "../config/api";
import { IClass } from "../interfaces/class";
import { toast } from "react-toastify";

const JoinClass: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [classes, setClasses] = useState<IClass[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const searchParams = new URLSearchParams(location.search);
  const subjectCode = searchParams.get("subject") || "";
  const streamParam = searchParams.get("stream") || "";
  const yearParam = searchParams.get("year") || "";

  useEffect(() => {
    const fetchClasses = async () => {
      try {
        const token = localStorage.getItem("authToken");
        const response = await axios.post(
          `${API_BASE_URL}/api/v1/fetch-class-subject`,
          {
            subject: subjectCode,
            stream: streamParam || undefined,
            year: yearParam ? parseInt(yearParam) : undefined,
          },
          {
            withCredentials: true,
            headers: token ? { Authorization: `Bearer ${token}` } : {},
          }
        );

        setClasses(response.data.classrooms || []);
        setLoading(false);
      } catch (err: any) {
        console.error("Failed to fetch classes:", err);
        setError("Failed to fetch classes. Please try again.");
        setLoading(false);
      }
    };

    fetchClasses();
  }, [subjectCode, streamParam, yearParam]);

  const handleClassDetailsNavigate = (classData: IClass) => {
    const classId = classData.ID || (classData as any).id || (classData as any).Id;
    if (!classId || classId === "undefined") {
      toast.error("Classroom identifier is missing.");
      return;
    }
    navigate(`/class-details/${classId}`);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex flex-col">
        <Navbar />
        <div className="flex-1 flex justify-center items-center">
          <div className="text-gray-600 text-lg">Loading available classes...</div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <Navbar />
      <div className="flex-1 max-w-6xl mx-auto py-10 px-4 w-full">
        {/* Header */}
        <div className="text-center mb-10">
          <h1 className="text-3xl font-extrabold text-gray-900">
            {subjectCode ? `${subjectCode} Classrooms` : "Available Classrooms"}
          </h1>
          <div className="flex items-center justify-center gap-2 mt-3 flex-wrap">
            {streamParam && (
              <span className="bg-blue-100 text-blue-800 text-xs font-semibold px-2.5 py-1 rounded">
                Branch: {streamParam}
              </span>
            )}
            {yearParam && (
              <span className="bg-purple-100 text-purple-800 text-xs font-semibold px-2.5 py-1 rounded">
                Year: {yearParam}
              </span>
            )}
            {subjectCode && (
              <span className="bg-emerald-100 text-emerald-800 text-xs font-semibold px-2.5 py-1 rounded">
                Subject: {subjectCode}
              </span>
            )}
          </div>
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-center mb-6">
            {error}
          </div>
        )}

        {classes && classes.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {classes.map((classData: IClass, idx: number) => {
              const classId = classData.ID || (classData as any).id || (classData as any).Id;
              const className = classData.Name || (classData as any).name || "Classroom";
              const classStream = classData.Stream || (classData as any).stream;
              const classYear = classData.Year || (classData as any).year;
              const classSubject = classData.Subject || (classData as any).subject;
              const classURL = classData.URL || (classData as any).url;
              const createdDate = classData.CreatedDate || (classData as any).createdDate;

              return (
                <div
                  key={classId || idx}
                  className="bg-white rounded-xl border border-gray-200 shadow-sm hover:shadow-md transition p-6 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2 mb-3">
                      <h2 className="text-xl font-bold text-gray-800 line-clamp-1">
                        {className}
                      </h2>
                      <span className="bg-blue-50 text-blue-700 text-xs font-bold px-2 py-0.5 rounded uppercase shrink-0">
                        {classStream}
                      </span>
                    </div>

                    <div className="space-y-1.5 text-sm text-gray-600 mb-4">
                      <p>
                        <span className="font-semibold text-gray-700">Subject:</span> {classSubject}
                      </p>
                      <p>
                        <span className="font-semibold text-gray-700">Year:</span> {classYear}
                      </p>
                      {createdDate && (
                        <p className="text-xs text-gray-400">
                          Created {new Date(createdDate).toLocaleDateString()}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="border-t border-gray-100 pt-4 flex items-center justify-between gap-2">
                    <button
                      onClick={() => handleClassDetailsNavigate(classData)}
                      className="bg-blue-600 hover:bg-blue-700 text-white px-3 py-1.5 rounded-lg text-xs font-semibold shadow-sm transition"
                    >
                      Materials & Assignments 📚
                    </button>

                    {classURL ? (
                      <a
                        href={classURL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 px-2.5 py-1.5 rounded-lg font-semibold text-xs flex items-center gap-1 transition"
                      >
                        <span>📹</span> Meet
                      </a>
                    ) : (
                      <span className="text-gray-400 text-xs italic">No link</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          !loading && (
            <div className="bg-white rounded-xl border border-gray-200 p-12 text-center max-w-md mx-auto">
              <div className="text-4xl mb-3">🏫</div>
              <h3 className="text-lg font-bold text-gray-800 mb-2">No classrooms found</h3>
              <p className="text-sm text-gray-600 mb-6">
                No active classrooms were found matching this criteria.
              </p>
              <div className="flex flex-col gap-2">
                <button
                  onClick={() => navigate("/class-select-stream")}
                  className="bg-blue-600 hover:bg-blue-700 text-white font-medium py-2 px-4 rounded-lg text-sm transition"
                >
                  &larr; Choose another branch or subject
                </button>
                <button
                  onClick={() => navigate("/create-class")}
                  className="text-gray-600 hover:text-blue-600 text-sm py-2 font-medium"
                >
                  Create a Classroom
                </button>
              </div>
            </div>
          )
        )}

        <div className="mt-8 text-center">
          <button
            onClick={() => navigate("/class-select-stream")}
            className="text-sm text-gray-600 hover:text-blue-600 font-medium underline"
          >
            &larr; Back to Branch Selection
          </button>
        </div>
      </div>
    </div>
  );
};

export default JoinClass;
