import React, { useEffect, useState } from "react";

export default function AdminNiveaux({ onBack, setView }: { onBack: () => void; setView?: (v: string) => void }) {
  const [niveaux, setNiveaux] = useState<any[]>([])
  const [loading, setLoading] = useState(false)

  const fetchNiveaux = async () => {
    setLoading(true)
    try {
      const res = await fetch('/api/admin/niveaux')
      const data = await res.json()
      setNiveaux(data.niveaux || [])
    } catch (e) {
      console.error('Impossible de charger les niveaux', e)
    } finally { setLoading(false) }
  }

  useEffect(() => { fetchNiveaux() }, [])

  const handleCreate = async () => {
    const nom = window.prompt('Nom du niveau (ex: 6ème)')
    if (!nom) return
    const cycle = window.prompt('Cycle (Collège / Lycée)', 'Collège') || 'Collège'
    try {
      const res = await fetch('/api/admin/niveaux', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ nom_classe: nom, cycle }) })
      if (!res.ok) throw await res.json()
      await fetchNiveaux()
      alert('Niveau créé')
    } catch (e: any) { alert(e?.error || 'Erreur') }
  }

  const handleEdit = async (id: string, currentName: string, currentCycle: string) => {
    const nom = window.prompt('Nom du niveau', currentName)
    if (!nom) return
    const cycle = window.prompt('Cycle', currentCycle) || currentCycle
    try {
      const res = await fetch(`/api/admin/niveaux/${encodeURIComponent(id)}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ nom_classe: nom, cycle }) })
      if (!res.ok) throw await res.json()
      await fetchNiveaux()
      alert('Modifié')
    } catch (e: any) { alert(e?.error || 'Erreur') }
  }

  const handleDelete = async (id: string) => {
    if (!confirm('Supprimer ce niveau ?')) return
    try {
      const res = await fetch(`/api/admin/niveaux/${encodeURIComponent(id)}`, { method: 'DELETE' })
      if (!res.ok) throw await res.json()
      await fetchNiveaux()
      alert('Supprimé')
    } catch (e: any) { alert(e?.error || 'Erreur') }
  }

  const handleManage = (id: string) => {
    try {
      localStorage.setItem('educonnect-admin-current-niveau', id)
      if (setView) setView('admin-niveau-matieres')
    } catch (e) {}
  }

  return (
    <div className="app-shell min-h-screen">
      <div className="max-w-5xl mx-auto px-4 pt-6 pb-12">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-black uppercase tracking-[0.18em] text-emerald-700">Administration</p>
            <h1 className="mt-1 text-2xl font-black text-slate-900">Niveaux scolaires</h1>
            <p className="mt-1 text-sm text-slate-500">Configurez les niveaux et les matières proposées à chaque classe.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button onClick={() => onBack()} className="rounded-full border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-600 transition hover:border-emerald-200 hover:text-emerald-800">Retour</button>
            <button onClick={handleCreate} className="rounded-full bg-emerald-700 px-5 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-800">+ Ajouter un niveau</button>
          </div>
        </div>

        <div className="surface-card overflow-hidden p-4 sm:p-5">
          {loading ? <p>Chargement...</p> : (
            <>
              {niveaux.length === 0 ? (
                <div>
                  <p className="text-sm text-slate-500">Aucun niveau trouvé.</p>
                  <pre className="mt-3 text-xs text-slate-400 bg-slate-50 p-2 rounded">{JSON.stringify(niveaux, null, 2)}</pre>
                </div>
              ) : (
                <div className="w-full overflow-x-auto"><table className="w-full min-w-[520px] table-auto">
                  <thead>
                    <tr>
                      <th className="text-left">Niveau</th>
                      <th className="text-left">Nombre de matières</th>
                      <th className="text-left">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {niveaux.map(n => (
                      <tr key={n.id_classe} className="border-t">
                        <td className="py-2">{n.nom_classe}</td>
                        <td className="py-2">{n.matieres_count || 0}</td>
                        <td className="py-2">
                          <button onClick={() => handleManage(n.id_classe)} className="mr-2 px-2 py-1 rounded border">Gérer</button>
                          <button onClick={() => handleEdit(n.id_classe, n.nom_classe, n.cycle)} className="mr-2 px-2 py-1 rounded border">Modifier</button>
                          <button onClick={() => handleDelete(n.id_classe)} className="px-2 py-1 rounded border text-red-600">Supprimer</button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table></div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  )
}
