import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import { BrowserRouter } from "react-router-dom";
import axios from "axios";
import { IFileRecord } from "../interfaces/fileManagement";
import ClassDetails from "./ClassDetails";

jest.mock("axios");
const mockedAxios = axios as jest.Mocked<typeof axios>;

jest.mock("react-router-dom", () => ({
  ...jest.requireActual("react-router-dom"),
  useParams: () => ({ classId: "cls-123" }),
  useNavigate: () => jest.fn(),
}));

jest.mock("../context/Auth-Context", () => ({
  useAuthContext: () => ({
    user: { id: "u-1", name: "Prof. Smith", email: "smith@university.edu" },
    role: "teacher",
  }),
}));

describe("File Management Data Structures", () => {
  it("correctly models a file record and stored file association with PascalCase", () => {
    const record: IFileRecord = {
      ID: "fr-123",
      StoredFileID: "sf-456",
      ClassroomID: "cls-789",
      UserID: "u-101",
      FileName: "Lecture_01_Trees.pdf",
      Category: "lecture_notes",
      Description: "Introduction to tree structures",
      Role: "teacher",
      Version: 1,
      IsActive: true,
      CreatedAt: new Date().toISOString(),
      UpdatedAt: new Date().toISOString(),
      StoredFile: {
        ID: "sf-456",
        SHA256Hash: "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
        StorageKey: "classroom-files/cls-789/hash_Lecture_01_Trees.pdf",
        SizeBytes: 1048576,
        MimeType: "application/pdf",
        ScanStatus: "clean",
        RefCount: 2,
        CreatedAt: new Date().toISOString(),
      },
    };

    expect(record.FileName).toBe("Lecture_01_Trees.pdf");
    expect(record.StoredFile?.ScanStatus).toBe("clean");
    expect(record.StoredFile?.RefCount).toBe(2);
    expect(record.Role).toBe("teacher");
  });

  it("correctly models a file record with camelCase JSON properties from backend", () => {
    const record: IFileRecord = {
      id: "fr-camel-123",
      storedFileId: "sf-camel-456",
      classroomId: "cls-789",
      userId: "u-101",
      fileName: "Lecture_02_Graphs.pdf",
      category: "study_material",
      description: "Graph traversal algorithms",
      role: "teacher",
      version: 1,
      isActive: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      storedFile: {
        id: "sf-camel-456",
        sha256Hash: "abcdef",
        storageKey: "classroom-files/cls-789/hash.pdf",
        sizeBytes: 2048,
        mimeType: "application/pdf",
        scanStatus: "clean",
        refCount: 1,
        createdAt: new Date().toISOString(),
      },
    };

    expect(record.fileName).toBe("Lecture_02_Graphs.pdf");
    expect(record.storedFile?.sizeBytes).toBe(2048);
  });
});

describe("ClassDetails Component Rendering with Backend Data", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("renders files and does not crash on camelCase JSON from backend", async () => {
    mockedAxios.get.mockImplementation((url: string) => {
      if (url.includes("/api/v1/classroom/cls-123/files")) {
        return Promise.resolve({
          data: {
            files: [
              {
                id: "file-1",
                fileName: "Unit_1_Algorithms.pdf",
                category: "lecture_notes",
                description: "Complete Unit 1 Notes",
                storedFile: { sizeBytes: 1048576 },
                user: { name: "Prof. Alan" },
                createdAt: "2026-11-19T10:00:00Z",
              },
            ],
            count: 1,
          },
        });
      }
      if (url.includes("/api/v1/classroom/cls-123/assignments")) {
        return Promise.resolve({
          data: {
            assignments: [
              {
                id: "assign-1",
                title: "Homework 1: Recursion",
                description: "Solve problems 1-5",
                dueDate: "2026-12-01T23:59:59Z",
                maxScore: 100,
                createdAt: "2026-11-19T10:00:00Z",
              },
            ],
          },
        });
      }
      if (url.includes("/api/v1/assignments/assign-1/submissions")) {
        return Promise.resolve({ data: { submissions: [] } });
      }
      // Classroom details
      return Promise.resolve({
        data: {
          classroom: {
            id: "cls-123",
            name: "Data Structures & Algorithms",
            stream: "COE",
            subject: "CS201",
            year: 2,
            url: "https://meet.google.com/abc-def-ghi",
            createdDate: "2026-11-01",
            teacher: { id: "t-1", name: "Prof. Alan", email: "alan@uni.edu" },
            isTeacher: true,
          },
        },
      });
    });

    render(
      <BrowserRouter>
        <ClassDetails />
      </BrowserRouter>
    );

    // Wait for classroom to load and display title
    await waitFor(() => {
      expect(screen.getByText("Data Structures & Algorithms")).toBeInTheDocument();
    });

    // Check that the material is displayed correctly without throwing
    await waitFor(() => {
      expect(screen.getByText("Unit_1_Algorithms.pdf")).toBeInTheDocument();
      expect(screen.getByText("Complete Unit 1 Notes")).toBeInTheDocument();
      expect(screen.getByText(/1 MB/i)).toBeInTheDocument();
    });
  });
});
