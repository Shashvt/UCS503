# Week 12

I worked on the CSP Vault storage logic and added SHA-256 hashing so duplicate files are not saved twice in S3.
I verified that uploading the same file again reuses the existing storage reference instead of creating a copy.
