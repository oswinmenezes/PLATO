// Local cross-platform builds bypass electron-builder's normal Windows icon step.
const fs = require('node:fs')
const { NtExecutable, NtExecutableResource, Resource, Data } = require('resedit')

const [, , executable, icon] = process.argv
const exe = NtExecutable.from(fs.readFileSync(executable), { ignoreCert: true })
const resources = NtExecutableResource.from(exe)
const images = Data.IconFile.from(fs.readFileSync(icon)).icons.map(item => item.data)
const group = Resource.IconGroupEntry.fromEntries(resources.entries)[0]
Resource.IconGroupEntry.replaceIconsForResource(resources.entries, group?.id ?? 1, group?.lang ?? 1033, images)
resources.outputResource(exe)
fs.writeFileSync(executable, Buffer.from(exe.generate()))
