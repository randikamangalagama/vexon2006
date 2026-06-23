import { Router } from "express";
import { db, clientsTable } from "@workspace/db";
import { eq, ilike, or } from "@workspace/db";
import {
  ListClientsQueryParams,
  CreateClientBody,
  GetClientParams,
  UpdateClientParams,
  UpdateClientBody,
  DeleteClientParams,
} from "@workspace/api-zod";

const router = Router();

router.get("/", async (req, res) => {
  const query = ListClientsQueryParams.parse(req.query);
  let clients;
  if (query.search) {
    clients = await db.select().from(clientsTable).where(
      or(
        ilike(clientsTable.name, `%${query.search}%`),
        ilike(clientsTable.email, `%${query.search}%`),
        ilike(clientsTable.phone, `%${query.search}%`)
      )
    );
  } else {
    clients = await db.select().from(clientsTable).orderBy(clientsTable.createdAt);
  }
  const mapped = clients.map((c) => ({
    ...c,
    createdAt: c.createdAt.toISOString(),
  }));
  res.json(mapped);
});

router.post("/", async (req, res) => {
  const body = CreateClientBody.parse(req.body);
  const [client] = await db.insert(clientsTable).values(body).returning();
  res.status(201).json({ ...client, createdAt: client.createdAt.toISOString() });
});

router.get("/:id", async (req, res) => {
  const { id } = GetClientParams.parse(req.params);
  const [client] = await db.select().from(clientsTable).where(eq(clientsTable.id, id));
  if (!client) { res.status(404).json({ error: "Client not found" }); return; }
  res.json({ ...client, createdAt: client.createdAt.toISOString() });
});

router.put("/:id", async (req, res) => {
  const { id } = UpdateClientParams.parse(req.params);
  const body = UpdateClientBody.parse(req.body);
  const [client] = await db.update(clientsTable).set(body).where(eq(clientsTable.id, id)).returning();
  if (!client) { res.status(404).json({ error: "Client not found" }); return; }
  res.json({ ...client, createdAt: client.createdAt.toISOString() });
});

router.delete("/:id", async (req, res) => {
  const { id } = DeleteClientParams.parse(req.params);
  await db.delete(clientsTable).where(eq(clientsTable.id, id));
  res.json({ success: true });
});

export default router;
