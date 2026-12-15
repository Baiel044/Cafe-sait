// Аракеттер журналы: ким, качан, эмнени өзгөрткөнү.
export function audit(tx, user, action, entity, entityId = null, oldValue = null, newValue = null) {
  return tx.auditLog.create({
    data: {
      user_id: user?.id ?? null,
      action,
      entity,
      entity_id: entityId === null || entityId === undefined ? null : String(entityId),
      old_value: oldValue ?? undefined,
      new_value: newValue ?? undefined,
    },
  });
}
