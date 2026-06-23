import { Router, type IRouter } from "express";
import healthRouter from "./health";
import clientsRouter from "./clients";
import ordersRouter from "./orders";
import budgetRouter from "./budget";
import dashboardRouter from "./dashboard";
import searchRouter from "./search";
import notificationsRouter from "./notifications";
import reportsRouter from "./reports";
import equipmentRouter from "./equipment";
import adminRouter from "./admin";
import packagesRouter from "./packages";
import fundsRouter from "./funds";
import settingsRouter from "./settings";
import partnersRouter from "./partners";

const router: IRouter = Router();

router.use(healthRouter);
router.use("/clients", clientsRouter);
router.use("/orders", ordersRouter);
router.use("/budget", budgetRouter);
router.use("/dashboard", dashboardRouter);
router.use("/search", searchRouter);
router.use("/notifications", notificationsRouter);
router.use("/reports", reportsRouter);
router.use("/equipment", equipmentRouter);
router.use("/admin", adminRouter);
router.use("/packages", packagesRouter);
router.use("/funds", fundsRouter);
router.use("/settings", settingsRouter);
router.use("/partners", partnersRouter);

export default router;
