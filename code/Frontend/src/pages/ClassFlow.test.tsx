import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { BrowserRouter, MemoryRouter } from "react-router-dom";
import ClassSelectStream from "./ClassSelectStream";
import ClassSelectYear from "./ClassSelectYear";
import ClassSelectSubject from "./ClassSelectSubject";
import JoinClass from "./joinClass";
import MyClasses from "./myClasses";
import axios from "axios";

const mockedUsedNavigate = jest.fn();
jest.mock("react-router-dom", () => ({
  ...jest.requireActual("react-router-dom"),
  useNavigate: () => mockedUsedNavigate,
}));

describe("Class Selection Flow Tests", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    localStorage.setItem("authToken", "test-user-token");
    localStorage.setItem("userRole", "student");
  });

  test("ClassSelectStream renders branch options and navigates on click", () => {
    render(
      <BrowserRouter>
        <ClassSelectStream />
      </BrowserRouter>
    );

    expect(screen.getByText(/Select Your Branch \/ Stream/i)).toBeInTheDocument();
    expect(screen.getByText(/Computer Engineering \(COE\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Computer Science \(COPC\)/i)).toBeInTheDocument();

    const coeButton = screen.getByText(/Computer Engineering \(COE\)/i);
    fireEvent.click(coeButton);

    expect(mockedUsedNavigate).toHaveBeenCalledWith("/class-select-year?stream=COE");
  });

  test("ClassSelectYear renders years and navigates on click with stream parameter", () => {
    render(
      <MemoryRouter initialEntries={["/class-select-year?stream=COE"]}>
        <ClassSelectYear />
      </MemoryRouter>
    );

    expect(screen.getByText(/Select Your Academic Year/i)).toBeInTheDocument();
    expect(screen.getByText(/1st Year/i)).toBeInTheDocument();
    expect(screen.getByText(/2nd Year/i)).toBeInTheDocument();

    const year2Button = screen.getByText(/2nd Year/i);
    fireEvent.click(year2Button);

    expect(mockedUsedNavigate).toHaveBeenCalledWith("/select-class-subject?stream=COE&year=2");
  });

  test("ClassSelectSubject fetches subjects and renders them", async () => {
    (axios.post as jest.Mock).mockResolvedValueOnce({
      data: { subjects: ["Operating Systems", "Computer Networks"] },
    });

    render(
      <MemoryRouter initialEntries={["/select-class-subject?stream=COE&year=2"]}>
        <ClassSelectSubject />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText("Operating Systems")).toBeInTheDocument();
      expect(screen.getByText("Computer Networks")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText("Operating Systems"));
    expect(mockedUsedNavigate).toHaveBeenCalledWith(
      "/join-class?subject=Operating%20Systems&stream=COE&year=2"
    );
  });

  test("JoinClass displays classrooms and allows navigation to ClassDetails with safe ID", async () => {
    (axios.post as jest.Mock).mockResolvedValueOnce({
      data: {
        classrooms: [
          {
            id: "uuid-class-123",
            name: "Operating Systems Lecture",
            stream: "COE",
            subject: "Operating Systems",
            year: 2,
            url: "https://meet.google.com/abc-defg-hij",
            createdDate: "2026-10-20T00:00:00Z",
          },
        ],
      },
    });

    render(
      <MemoryRouter initialEntries={["/join-class?subject=Operating%20Systems&stream=COE&year=2"]}>
        <JoinClass />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText("Operating Systems Lecture")).toBeInTheDocument();
    });

    const materialsButton = screen.getByText(/Materials & Assignments 📚/i);
    fireEvent.click(materialsButton);

    expect(mockedUsedNavigate).toHaveBeenCalledWith("/class-details/uuid-class-123");
  });

  test("MyClasses loads classes and navigates to class details on Manage click", async () => {
    (axios.get as jest.Mock).mockResolvedValueOnce({
      data: {
        classrooms: [
          {
            ID: "uuid-myclass-456",
            Name: "Distributed Systems",
            Stream: "COPC",
            Subject: "Distributed Systems",
            Year: 3,
            CreatedDate: "2026-10-15T00:00:00Z",
          },
        ],
      },
    });

    render(
      <BrowserRouter>
        <MyClasses />
      </BrowserRouter>
    );

    await waitFor(() => {
      expect(screen.getAllByText("Distributed Systems").length).toBeGreaterThan(0);
    });

    const manageButton = screen.getByText(/Manage & Files/i);
    fireEvent.click(manageButton);

    expect(mockedUsedNavigate).toHaveBeenCalledWith("/class-details/uuid-myclass-456");
  });
});
