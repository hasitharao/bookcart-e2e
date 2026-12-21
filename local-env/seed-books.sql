-- Sample catalogue for local testing. The upstream schema script creates the tables but no books.
-- Idempotent: does nothing if the Book table already has rows.
-- 14 books, 5 categories, one author (J.K. Rowling) with two books so author search has something to prove.
-- All covers use the default image that ships with the app (wwwroot/Upload/Default_image.jpg).
IF NOT EXISTS (SELECT 1 FROM Book)
BEGIN
  INSERT INTO Book (Title, Author, Category, Price, CoverFileName) VALUES
    ('Steve Jobs',                              'Walter Isaacson',     'Biography', 499.00, 'Default_image.jpg'),
    ('Long Walk to Freedom',                    'Nelson Mandela',      'Biography', 450.00, 'Default_image.jpg'),
    ('Wings of Fire',                           'A. P. J. Abdul Kalam','Biography', 299.00, 'Default_image.jpg'),
    ('To Kill a Mockingbird',                   'Harper Lee',          'Fiction',   350.00, 'Default_image.jpg'),
    ('The Alchemist',                           'Paulo Coelho',        'Fiction',   275.00, 'Default_image.jpg'),
    ('Animal Farm',                             'George Orwell',       'Fiction',   199.00, 'Default_image.jpg'),
    ('The Da Vinci Code',                       'Dan Brown',           'Mystery',   399.00, 'Default_image.jpg'),
    ('Murder on the Orient Express',            'Agatha Christie',     'Mystery',   325.00, 'Default_image.jpg'),
    ('The Girl with the Dragon Tattoo',         'Stieg Larsson',       'Mystery',   425.00, 'Default_image.jpg'),
    ('Harry Potter and the Chamber of Secrets', 'J.K. Rowling',        'Fantasy',   520.00, 'Default_image.jpg'),
    ('Harry Potter and the Prisoner of Azkaban','J.K. Rowling',        'Fantasy',   540.00, 'Default_image.jpg'),
    ('The Hobbit',                              'J.R.R. Tolkien',      'Fantasy',   380.00, 'Default_image.jpg'),
    ('Pride and Prejudice',                     'Jane Austen',         'Romance',   225.00, 'Default_image.jpg'),
    ('The Notebook',                            'Nicholas Sparks',     'Romance',   310.00, 'Default_image.jpg');
END
GO
