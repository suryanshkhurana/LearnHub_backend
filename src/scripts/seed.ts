import dotenv from "dotenv";
import mongoose from "mongoose";
import User from "../model/user.model.js";
import Course from "../model/course.model.js";
import Lecture from "../model/lecture.model.js";
import Progress from "../model/progress.model.js";
import Payment from "../model/payment.model.js";

dotenv.config();

const DEFAULT_PASSWORD = "Test@123";
const SHOULD_RESET = process.argv.includes("--reset");

const SAMPLE_VIDEO_URLS = [
    "https://samplelib.com/lib/preview/mp4/sample-5s.mp4",
    "https://samplelib.com/lib/preview/mp4/sample-10s.mp4",
    "https://samplelib.com/lib/preview/mp4/sample-15s.mp4",
    "https://samplelib.com/lib/preview/mp4/sample-20s.mp4",
];

type UserRole = "student" | "instructor" | "admin";

type SeedUser = {
    name: string;
    email: string;
    role: UserRole;
    avatar: string;
};

type SeedCourse = {
    title: string;
    description: string;
    category: string;
    estimatedHours: number;
    level: "beginner" | "intermediate" | "advanced";
    language: string;
    weeklyEffortHours?: number;
    maxStudents: number;
    price: number;
    isPaid: boolean;
    status: "draft" | "published" | "archived";
};

type SeedLecture = {
    title: string;
    description: string;
    isPreview?: boolean;
    videoUrl?: string;
};

const USERS: SeedUser[] = [
    {
        name: "Arjun Mehta",
        email: "instructor1@example.com",
        role: "instructor",
        avatar: "https://i.pravatar.cc/300?img=11",
    },
    {
        name: "Neha Sharma",
        email: "instructor2@example.com",
        role: "instructor",
        avatar: "https://i.pravatar.cc/300?img=12",
    },
    {
        name: "Aarav Singh",
        email: "student1@example.com",
        role: "student",
        avatar: "https://i.pravatar.cc/300?img=21",
    },
    {
        name: "Isha Patel",
        email: "student2@example.com",
        role: "student",
        avatar: "https://i.pravatar.cc/300?img=22",
    },
    {
        name: "Kabir Rao",
        email: "student3@example.com",
        role: "student",
        avatar: "https://i.pravatar.cc/300?img=23",
    },
    {
        name: "Sara Khan",
        email: "student4@example.com",
        role: "student",
        avatar: "https://i.pravatar.cc/300?img=24",
    },
    {
        name: "Platform Admin",
        email: "admin@example.com",
        role: "admin",
        avatar: "https://i.pravatar.cc/300?img=9",
    },
];

const COURSE_BLUEPRINTS: Record<string, SeedCourse> = {
    react: {
        title: "React Frontend Mastery",
        description:
            "Build modern React apps with component architecture, hooks, routing, and clean state patterns.",
        category: "Frontend",
        estimatedHours: 26,
        level: "beginner",
        language: "English",
        weeklyEffortHours: 5,
        maxStudents: 0,
        price: 0,
        isPaid: false,
        status: "published",
    },
    node: {
        title: "Node.js API Engineering",
        description:
            "Design and build production-grade REST APIs with Node.js, Express, auth, and testing workflows.",
        category: "Backend",
        estimatedHours: 34,
        level: "intermediate",
        language: "English",
        weeklyEffortHours: 6,
        maxStudents: 0,
        price: 3999,
        isPaid: true,
        status: "published",
    },
    data: {
        title: "Data Science with Python",
        description:
            "Learn Python fundamentals for data science, exploratory analysis, and applied machine learning basics.",
        category: "Data Science",
        estimatedHours: 42,
        level: "intermediate",
        language: "English",
        weeklyEffortHours: 7,
        maxStudents: 0,
        price: 5999,
        isPaid: true,
        status: "published",
    },
    systemDesign: {
        title: "System Design Interview Prep",
        description:
            "Master scalable architecture patterns, tradeoffs, and communication strategies for interviews.",
        category: "Backend",
        estimatedHours: 18,
        level: "advanced",
        language: "English",
        weeklyEffortHours: 4,
        maxStudents: 0,
        price: 0,
        isPaid: false,
        status: "draft",
    },
};

const COURSE_LECTURES: Record<string, SeedLecture[]> = {
    react: [
        { title: "Welcome and Course Roadmap", description: "How to get the most out of this course.", isPreview: true },
        { title: "React Components and Props", description: "Build reusable UI blocks with props." },
        { title: "State and Events", description: "Understand local state and user interactions." },
        { title: "Hooks Deep Dive", description: "UseEffect, useMemo, and custom hooks in practice." },
    ],
    node: [
        { title: "API Fundamentals", description: "HTTP, REST, and API design principles.", isPreview: true },
        { title: "Express Routing and Middleware", description: "Structure routes and reusable middleware." },
        { title: "JWT Authentication", description: "Implement secure auth and refresh token flow." },
        { title: "Testing and Hardening", description: "Validate API behavior and strengthen reliability." },
    ],
    data: [
        { title: "Python for Data Work", description: "Set up your data stack and workflow.", isPreview: true },
        { title: "NumPy and Pandas", description: "Work with tabular data and vectorized operations." },
        { title: "Visualization Essentials", description: "Communicate findings through clear charts." },
        { title: "Intro to ML Pipelines", description: "Build and evaluate baseline ML models." },
    ],
    systemDesign: [
        { title: "Design Interview Framework", description: "A practical framework to solve open problems.", isPreview: true },
        { title: "Caching and Load Balancing", description: "Scale throughput and lower latency." },
        { title: "Sharding and Data Partitioning", description: "Split data strategically across nodes." },
        { title: "End-to-End Design Exercise", description: "Apply patterns to a real-world system." },
    ],
};

const assertEnv = () => {
    if (!process.env.MONGO_URI) {
        throw new Error("MONGO_URI is required in environment variables (.env)");
    }
};

const upsertUser = async (input: SeedUser) => {
    let user = await User.findOne({ email: input.email });

    if (!user) {
        user = new User({
            name: input.name,
            email: input.email,
            password: DEFAULT_PASSWORD,
            role: input.role,
            avatar: input.avatar,
            isVerified: true,
        });
    } else {
        user.name = input.name;
        user.role = input.role;
        user.avatar = input.avatar;
        user.isVerified = true;
        user.password = DEFAULT_PASSWORD;
    }

    await user.save();
    return user;
};

const upsertCourse = async (instructorId: mongoose.Types.ObjectId, data: SeedCourse) => {
    let course = await Course.findOne({ title: data.title, instructor: instructorId });

    if (!course) {
        course = new Course({
            ...data,
            learningFormat: "self-paced",
            instructor: instructorId,
        });
    } else {
        Object.assign(course, {
            ...data,
            learningFormat: "self-paced",
            instructor: instructorId,
        });
    }

    await course.save();
    return course;
};

const replaceCourseLectures = async (
    courseId: mongoose.Types.ObjectId,
    lectureBlueprints: SeedLecture[]
) => {
    await Lecture.deleteMany({ course: courseId });

    const lectures = await Lecture.insertMany(
        lectureBlueprints.map((lecture, index) => ({
            title: lecture.title,
            description: lecture.description,
            course: courseId,
            order: index + 1,
            isPreview: !!lecture.isPreview,
            videoUrl: lecture.videoUrl ?? SAMPLE_VIDEO_URLS[index % SAMPLE_VIDEO_URLS.length],
        }))
    );

    await Course.findByIdAndUpdate(courseId, {
        $set: { lectures: lectures.map((lecture) => lecture._id) },
    });

    return lectures;
};

const setEnrollments = async (
    studentToCourses: Map<string, mongoose.Types.ObjectId[]>,
    courseToStudents: Map<string, mongoose.Types.ObjectId[]>
) => {
    const studentUpdates = Array.from(studentToCourses.entries()).map(([studentId, courseIds]) =>
        User.findByIdAndUpdate(studentId, { $set: { enrolledCourses: courseIds } })
    );

    const courseUpdates = Array.from(courseToStudents.entries()).map(([courseId, studentIds]) =>
        Course.findByIdAndUpdate(courseId, { $set: { enrolledStudents: studentIds } })
    );

    await Promise.all([...studentUpdates, ...courseUpdates]);
};

const upsertProgress = async (
    userId: mongoose.Types.ObjectId,
    courseId: mongoose.Types.ObjectId,
    lectureIds: mongoose.Types.ObjectId[],
    completedCount: number
) => {
    const boundedCompleted = Math.max(0, Math.min(completedCount, lectureIds.length));
    const completedLectures = lectureIds.slice(0, boundedCompleted);
    const completionPercentage =
        lectureIds.length > 0 ? Math.round((completedLectures.length / lectureIds.length) * 100) : 0;

    await Progress.findOneAndUpdate(
        { user: userId, course: courseId },
        {
            $set: {
                user: userId,
                course: courseId,
                completedLectures,
                completionPercentage,
                isCompleted: completionPercentage === 100,
            },
        },
        { upsert: true, new: true }
    );
};

const upsertPayment = async (params: {
    userId: mongoose.Types.ObjectId;
    courseId: mongoose.Types.ObjectId;
    amount: number;
    status: "paid" | "failed" | "created";
    orderSuffix: string;
}) => {
    const orderId = `order_seed_${params.orderSuffix}`;

    const paymentUpdate: Record<string, unknown> = {
        user: params.userId,
        course: params.courseId,
        amount: params.amount,
        currency: "INR",
        status: params.status,
        razorpayOrderId: orderId,
    };

    if (params.status === "paid") {
        paymentUpdate.razorpayPaymentId = `pay_seed_${params.orderSuffix}`;
        paymentUpdate.razorpaySignature = `sig_seed_${params.orderSuffix}`;
    }

    await Payment.findOneAndUpdate(
        { razorpayOrderId: orderId },
        { $set: paymentUpdate },
        { upsert: true, new: true }
    );
};

const resetCollections = async () => {
    await Promise.all([
        Payment.deleteMany({}),
        Progress.deleteMany({}),
        Lecture.deleteMany({}),
        Course.deleteMany({}),
        User.deleteMany({}),
    ]);
};

const main = async () => {
    assertEnv();
    await mongoose.connect(process.env.MONGO_URI as string);

    if (SHOULD_RESET) {
        console.log("Reset mode enabled: clearing users, courses, lectures, progress, and payments...");
        await resetCollections();
    }

    const seededUsers = await Promise.all(USERS.map((user) => upsertUser(user)));
    const userByEmail = new Map(seededUsers.map((user) => [user.email, user]));

    const instructor1 = userByEmail.get("instructor1@example.com");
    const instructor2 = userByEmail.get("instructor2@example.com");

    if (!instructor1 || !instructor2) {
        throw new Error("Expected instructor seed users were not created");
    }

    const courseReact = await upsertCourse(instructor1._id, COURSE_BLUEPRINTS.react);
    const courseNode = await upsertCourse(instructor1._id, COURSE_BLUEPRINTS.node);
    const courseData = await upsertCourse(instructor2._id, COURSE_BLUEPRINTS.data);
    const courseSystemDesign = await upsertCourse(instructor2._id, COURSE_BLUEPRINTS.systemDesign);

    const lecturesReact = await replaceCourseLectures(courseReact._id, COURSE_LECTURES.react);
    const lecturesNode = await replaceCourseLectures(courseNode._id, COURSE_LECTURES.node);
    const lecturesData = await replaceCourseLectures(courseData._id, COURSE_LECTURES.data);
    await replaceCourseLectures(courseSystemDesign._id, COURSE_LECTURES.systemDesign);

    const student1 = userByEmail.get("student1@example.com");
    const student2 = userByEmail.get("student2@example.com");
    const student3 = userByEmail.get("student3@example.com");
    const student4 = userByEmail.get("student4@example.com");

    if (!student1 || !student2 || !student3 || !student4) {
        throw new Error("Expected student seed users were not created");
    }

    const studentToCourses = new Map<string, mongoose.Types.ObjectId[]>();
    studentToCourses.set(student1._id.toString(), [courseReact._id, courseNode._id]);
    studentToCourses.set(student2._id.toString(), [courseReact._id, courseData._id]);
    studentToCourses.set(student3._id.toString(), [courseReact._id]);
    studentToCourses.set(student4._id.toString(), []);

    const courseToStudents = new Map<string, mongoose.Types.ObjectId[]>();
    courseToStudents.set(courseReact._id.toString(), [student1._id, student2._id, student3._id]);
    courseToStudents.set(courseNode._id.toString(), [student1._id]);
    courseToStudents.set(courseData._id.toString(), [student2._id]);
    courseToStudents.set(courseSystemDesign._id.toString(), []);

    await setEnrollments(studentToCourses, courseToStudents);

    await Promise.all([
        upsertProgress(student1._id, courseReact._id, lecturesReact.map((l) => l._id), 3),
        upsertProgress(student1._id, courseNode._id, lecturesNode.map((l) => l._id), 1),
        upsertProgress(student2._id, courseReact._id, lecturesReact.map((l) => l._id), 4),
        upsertProgress(student2._id, courseData._id, lecturesData.map((l) => l._id), 2),
        upsertProgress(student3._id, courseReact._id, lecturesReact.map((l) => l._id), 1),
    ]);

    await Promise.all([
        upsertPayment({
            userId: student1._id,
            courseId: courseNode._id,
            amount: courseNode.price * 100,
            status: "paid",
            orderSuffix: `${student1._id.toString().slice(-6)}_${courseNode._id.toString().slice(-6)}`,
        }),
        upsertPayment({
            userId: student2._id,
            courseId: courseData._id,
            amount: courseData.price * 100,
            status: "paid",
            orderSuffix: `${student2._id.toString().slice(-6)}_${courseData._id.toString().slice(-6)}`,
        }),
        upsertPayment({
            userId: student3._id,
            courseId: courseNode._id,
            amount: courseNode.price * 100,
            status: "failed",
            orderSuffix: `${student3._id.toString().slice(-6)}_${courseNode._id.toString().slice(-6)}_failed`,
        }),
        upsertPayment({
            userId: student4._id,
            courseId: courseData._id,
            amount: courseData.price * 100,
            status: "created",
            orderSuffix: `${student4._id.toString().slice(-6)}_${courseData._id.toString().slice(-6)}_created`,
        }),
    ]);

    const [userCount, courseCount, lectureCount, progressCount, paymentCount] = await Promise.all([
        User.countDocuments(),
        Course.countDocuments(),
        Lecture.countDocuments(),
        Progress.countDocuments(),
        Payment.countDocuments(),
    ]);

    console.log("\nSeed completed successfully.");
    console.log(`Users: ${userCount}`);
    console.log(`Courses: ${courseCount}`);
    console.log(`Lectures: ${lectureCount}`);
    console.log(`Progress records: ${progressCount}`);
    console.log(`Payments: ${paymentCount}`);

    console.log("\nTest credentials:");
    console.log("Password for all seeded accounts: Test@123");
    console.log("Instructors: instructor1@example.com, instructor2@example.com");
    console.log("Students: student1@example.com, student2@example.com, student3@example.com, student4@example.com");
    console.log("Admin: admin@example.com");
};

main()
    .catch((error) => {
        console.error("Seed failed:", error);
        process.exitCode = 1;
    })
    .finally(async () => {
        await mongoose.disconnect();
    });
